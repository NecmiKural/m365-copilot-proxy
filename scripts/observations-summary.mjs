import { createReadStream } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";

export function parseArgs(args) {
  const options = {
    file: process.env.M365_OBSERVATIONS_FILE
      ? resolve(join(homedir(), ".config", "opencode-m365"), process.env.M365_OBSERVATIONS_FILE)
      : join(homedir(), ".config", "opencode-m365", "observations.ndjson"),
    since: null,
  };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--file" && args[i + 1]) options.file = resolve(args[++i]);
    else if (args[i] === "--since" && args[i + 1]) options.since = new Date(args[++i]);
    else throw new Error(`Unknown or incomplete argument: ${args[i]}`);
  }
  if (options.since && Number.isNaN(options.since.getTime())) {
    throw new Error("--since must be a valid ISO timestamp");
  }
  return options;
}

export async function summarize(file, since = null) {
  const counts = new Map();
  const recoveryRules = new Map();
  const clients = new Map();
  const toolCounts = new Map();
  const failureReasons = new Map();
  const toolSchemas = [];
  let requests = 0;
  let toolBearing = 0;
  let recoveryResults = 0;
  let recoverySuccesses = 0;
  const lines = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line.trim()) continue;
    const event = JSON.parse(line);
    if (since && new Date(event.ts) < since) continue;
    counts.set(event.kind, (counts.get(event.kind) ?? 0) + 1);
    if (event.kind === "request") {
      requests++;
      // A request recorded before deploy 21 carries no client: that is "unknown",
      // not a family called none.
      const client = typeof event.client === "string" && event.client ? event.client : "unknown";
      clients.set(client, (clients.get(client) ?? 0) + 1);
      const tools = Number(event.tools) || 0;
      toolCounts.set(tools, (toolCounts.get(tools) ?? 0) + 1);
      if (tools > 0) {
        toolBearing++;
        if (Number.isFinite(event.tools_chars)) toolSchemas.push(event.tools_chars);
      }
    }
    if (event.kind === "upstream_http_error" && event.reason) {
      failureReasons.set(event.reason, (failureReasons.get(event.reason) ?? 0) + 1);
    }
    if (event.kind === "recovery" && event.rule) {
      recoveryRules.set(event.rule, (recoveryRules.get(event.rule) ?? 0) + 1);
    }
    if (event.kind === "recovery_result") {
      recoveryResults++;
      if (event.hasToolCalls === true) recoverySuccesses++;
    }
  }
  return {
    counts, recoveryRules, recoveryResults, recoverySuccesses,
    clients, toolCounts, failureReasons, toolSchemas, requests, toolBearing,
  };
}

/** The rows for one entry-per-key map, in descending count order. */
function rowsOf(map, indent = "  ") {
  return [...map]
    .sort(([a, aCount], [b, bCount]) => bCount - aCount || String(a).localeCompare(String(b)))
    .map(([key, count]) => `${indent}${key}: ${count}`);
}

export function formatSummary(summary) {
  const percentage = summary.recoveryResults
    ? ((summary.recoverySuccesses / summary.recoveryResults) * 100).toFixed(1)
    : "n/a";
  const rows = [
    "Observation counts:",
    ...[...summary.counts].sort(([a], [b]) => a.localeCompare(b))
      .map(([kind, count]) => `  ${kind}: ${count}`),
    `Recovery success: ${summary.recoverySuccesses}/${summary.recoveryResults} (${percentage}${percentage === "n/a" ? "" : "%"})`,
    "Recovery rules:",
    ...([...summary.recoveryRules].length
      ? [...summary.recoveryRules].sort(([a], [b]) => a.localeCompare(b))
        .map(([rule, count]) => `  ${rule}: ${count}`)
      : ["  none"]),
    `Genuine HTTP 429: ${summary.counts.get("throttle") ?? 0}`,
    `Fallback model: ${summary.counts.get("fallback_model") ?? 0}`,
    "Client families:",
    ...(summary.clients?.size ? rowsOf(summary.clients) : ["  none"]),
    `Tool-bearing requests: ${summary.toolBearing ?? 0} of ${summary.requests ?? 0}`,
    (() => {
      const sizes = [...(summary.toolSchemas ?? [])].sort((a, b) => a - b);
      if (sizes.length === 0) return "  schema size: not measured";
      const median = sizes.length % 2
        ? sizes[(sizes.length - 1) / 2]
        : Math.round((sizes[sizes.length / 2 - 1] + sizes[sizes.length / 2]) / 2);
      return `  schema size: median ${median} chars over ${sizes.length} measured, max ${sizes[sizes.length - 1]}`;
    })(),
    "Tools per request:",
    ...(summary.toolCounts?.size ? rowsOf(summary.toolCounts) : ["  none"]),
    "Upstream failure classes:",
    ...(summary.failureReasons?.size ? rowsOf(summary.failureReasons) : ["  none"]),
  ];
  return `${rows.join("\n")}\n`;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  process.stdout.write(formatSummary(await summarize(options.file, options.since)));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
