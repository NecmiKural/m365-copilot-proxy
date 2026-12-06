import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { formatSummary, parseArgs, summarize } from "./observations-summary.mjs";

describe("observations-summary", () => {
  it("summarizes a fixture and filters by --since", async () => {
    const dir = mkdtempSync(join(tmpdir(), "observations-"));
    const file = join(dir, "fixture.ndjson");
    const events = [
      { ts: "2026-11-09T08:00:00.000Z", kind: "request" },
      { ts: "2026-11-09T09:00:00.000Z", kind: "recovery", rule: "H52" },
      { ts: "2026-11-09T09:01:00.000Z", kind: "recovery_result", hasToolCalls: true },
      { ts: "2026-11-09T09:02:00.000Z", kind: "recovery", rule: "H51" },
      { ts: "2026-11-09T09:03:00.000Z", kind: "recovery_result", hasToolCalls: false },
      { ts: "2026-11-09T09:04:00.000Z", kind: "throttle" },
      { ts: "2026-11-09T09:05:00.000Z", kind: "fallback_model" },
    ];
    writeFileSync(file, `${events.map(JSON.stringify).join("\n")}\n`);
    const options = parseArgs(["--file", file, "--since", "2026-11-09T08:30:00Z"]);
    const text = formatSummary(await summarize(options.file, options.since));
    expect(text).not.toContain("\n  request: ");
    expect(text).toContain("recovery: 2");
    expect(text).toContain("Recovery success: 1/2 (50.0%)");
    expect(text).toContain("H51: 1");
    expect(text).toContain("H52: 1");
    expect(text).toContain("Genuine HTTP 429: 1");
    expect(text).toContain("Fallback model: 1");
  });

  it("rejects an invalid --since value", () => {
    expect(() => parseArgs(["--since", "not-a-date"])).toThrow("valid ISO timestamp");
  });

  it("breaks requests down by client family, tool count and schema size", async () => {
    const dir = mkdtempSync(join(tmpdir(), "observations-clients-"));
    const file = join(dir, "clients.ndjson");
    const events = [
      { ts: "2026-11-29T09:00:00.000Z", kind: "request", tools: 21 },
      { ts: "2026-12-06T09:00:00.000Z", kind: "request", tools: 21, tools_chars: 41425, client: "hermes" },
      { ts: "2026-12-06T09:01:00.000Z", kind: "request", tools: 21, tools_chars: 28246, client: "hermes" },
      { ts: "2026-12-06T09:02:00.000Z", kind: "request", tools: 0, tools_chars: 0, client: "pi" },
      { ts: "2026-12-06T09:03:00.000Z", kind: "upstream_http_error", status: 502, reason: "timeout", client: "pi" },
      { ts: "2026-12-06T09:04:00.000Z", kind: "upstream_http_error", status: 502, reason: "auth" },
    ];
    writeFileSync(file, `${events.map(JSON.stringify).join("\n")}\n`);
    const text = formatSummary(await summarize(file));
    expect(text).toContain("Client families:");
    expect(text).toContain("hermes: 2");
    expect(text).toContain("pi: 1");
    expect(text).toContain("unknown: 1"); // the pre-deploy-21 request carries no client
    expect(text).toContain("Tools per request:");
    expect(text).toContain("21: 3");
    expect(text).toContain("0: 1");
    // The median is over the measured tool-bearing requests only (41425, 28246).
    expect(text).toContain("Tool-bearing requests: 3 of 4");
    expect(text).toContain("median 34836 chars over 2 measured");
    expect(text).toContain("Upstream failure classes:");
    expect(text).toContain("timeout: 1");
    expect(text).toContain("auth: 1");
  });

  it("says so plainly when nothing has been measured yet", async () => {
    const dir = mkdtempSync(join(tmpdir(), "observations-empty-"));
    const file = join(dir, "empty.ndjson");
    writeFileSync(file, `${JSON.stringify({ ts: "2026-12-06T09:00:00.000Z", kind: "request", tools: 0 })}\n`);
    const text = formatSummary(await summarize(file));
    expect(text).toContain("Tool-bearing requests: 0 of 1");
    expect(text).toContain("not measured");
  });
});
