// The model re-sending the same call, unchanged, is a loop: its result is
// already in the conversation, so the repeat buys nothing and, on a metered
// model, costs a turn of the day's allowance. Ported from the idea in
// TheSorian/M365CopilotOpencodePlus (MIT), which recorded a live `git push`
// replaying twelve times behind the same error while the model narrated that it
// had no tools. The threshold is three: two identical calls is a wasted round
// trip, three is a loop.

/** The least history of one call that counts as a loop. */
export const CALL_LOOP_THRESHOLD = 3;

interface ToolCallLike {
  function: { name: string; arguments?: string };
}

interface HistoryLike {
  role: string;
  tool_calls?: ToolCallLike[];
}

/** One call's identity: the tool and the exact arguments it was given. */
export function callLoopKey(call: ToolCallLike): string {
  return `${call.function.name}|${call.function.arguments ?? ""}`;
}

/**
 * The note to prepend when the history ends in the same call, repeated. The walk
 * stops at the last user message — a new instruction starts a new piece of work,
 * and repeating a call across that boundary is not the same loop.
 */
export function callLoopNote(history: ReadonlyArray<HistoryLike>, threshold = CALL_LOOP_THRESHOLD): string | null {
  const keys: string[] = [];
  for (let i = history.length - 1; i >= 0; i--) {
    const message = history[i];
    if (message.role === "user") break;
    if (message.role !== "assistant" || !Array.isArray(message.tool_calls)) continue;
    for (let j = message.tool_calls.length - 1; j >= 0; j--) keys.push(callLoopKey(message.tool_calls[j]));
  }
  if (keys.length === 0) return null;
  const key = keys[0];
  let repeats = 0;
  while (repeats < keys.length && keys[repeats] === key) repeats++;
  if (repeats < threshold) return null;

  const bar = key.indexOf("|");
  const name = key.slice(0, bar);
  const args = key.slice(bar + 1);
  const shown = args.length > 220 ? `${args.slice(0, 220)}...` : args;
  return [
    `Note: this exact call has already been sent ${repeats} times, unchanged — \`${name}\` with arguments \`${shown}\`.`,
    "Its result is already above. Do not send it unchanged again: change what failed, take a different step, or answer the user with what you have.",
  ].join("\n");
}

/**
 * M365 sometimes sends one tool-bearing reply twice, byte for byte, in a single
 * message (a live shape; the second copy is what made the parser see two fences and
 * classify the whole thing as prose). Collapse it back to one copy — but only when
 * the half is really a call to a tool this request offered, so doubled prose and
 * genuinely repeated text survive untouched.
 */
export function collapseExactRepeatedToolReply<T extends { function: { name: string } }>(
  text: string,
  tools: ReadonlyArray<T> | undefined,
): string {
  if (!tools?.length || text.length === 0 || text.length % 2 !== 0) return text;
  const half = text.length / 2;
  const first = text.slice(0, half);
  if (first !== text.slice(half)) return text;
  const names = new Set(tools.map((t) => t.function.name));
  for (const match of first.matchAll(/^[ \t]*(?:`{3,}|~{3,})[ \t]*([\w.-]+)[ \t]*$/gm)) {
    if (names.has(match[1])) return first;
  }
  return text;
}

/**
 * A shell call that cannot advance anything: `true`, `false`, a bare `:`, a comment,
 * or `echo` of some words — possibly several of those joined by `;`, `&&`, `||` or a
 * newline. A client runs it, sees a clean exit, and the turn closes as if work had
 * been done, which is how "echo done" ends up standing in for the task.
 */
export function isNoOpShellCommand(command: string): boolean {
  const parts = command
    .split(/\s*(?:\r?\n|;|&&|\|\|)\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return false;
  return parts.every((part) =>
    /^(?:true|false|:)$/i.test(part) ||
    /^echo(?:\s+(?:"(?:[^"\\]|\\.)*"|'[^']*'|[A-Za-z0-9_.,:/@%+=~-]+))*\s*$/.test(part) ||
    /^#/.test(part),
  );
}
