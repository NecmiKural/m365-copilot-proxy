import { describe, expect, it } from "vitest";
import { callLoopKey, callLoopNote, collapseExactRepeatedToolReply, isNoOpShellCommand } from "./repeat.js";

const call = (name: string, args: string) => ({ role: "assistant", tool_calls: [{ function: { name, arguments: args } }] });
const result = () => ({ role: "tool" });
const prose = { role: "assistant" };

describe("callLoopNote", () => {
  it("names the call once it has been sent three times unchanged", () => {
    const note = callLoopNote([
      { role: "user" },
      call("shell", '{"command":"git push origin <branch>"}'),
      result(),
      call("shell", '{"command":"git push origin <branch>"}'),
      result(),
      call("shell", '{"command":"git push origin <branch>"}'),
      result(),
    ]);
    expect(note).toContain("sent 3 times");
    expect(note).toContain("`shell`");
    expect(note).toContain("git push origin");
    expect(note).toContain("Do not send it unchanged again");
  });

  it("stays out for two identical calls and for calls that differ", () => {
    expect(callLoopNote([
      { role: "user" },
      call("shell", "ls"),
      result(),
      call("shell", "ls"),
      result(),
    ])).toBeNull();
    expect(callLoopNote([
      { role: "user" },
      call("shell", "ls"),
      result(),
      call("shell", "ls -la"),
      result(),
      call("shell", "pwd"),
      result(),
    ])).toBeNull();
  });

  it("does not count across a new user instruction", () => {
    expect(callLoopNote([
      { role: "user" },
      call("shell", "ls"),
      result(),
      call("shell", "ls"),
      result(),
      call("shell", "ls"),
      result(),
      { role: "user" },
      call("shell", "ls"),
      result(),
    ])).toBeNull();
  });

  it("ignores tool results and prose between the calls", () => {
    const note = callLoopNote([
      call("read_file", '{"path":"a.txt"}'),
      result(),
      prose,
      call("read_file", '{"path":"a.txt"}'),
      result(),
      call("read_file", '{"path":"a.txt"}'),
      result(),
    ]);
    expect(note).toContain("sent 3 times");
  });

  it("reports the last call, not an older run of repeats", () => {
    const note = callLoopNote([
      call("shell", "one"),
      result(),
      call("shell", "one"),
      result(),
      call("shell", "two"),
      result(),
    ]);
    expect(note).toBeNull();
  });

  it("takes a threshold and stays quiet with no calls at all", () => {
    expect(callLoopNote([
      { role: "user" },
      call("shell", "ls"),
      result(),
      call("shell", "ls"),
      result(),
    ], 2)).toContain("sent 2 times");
    expect(callLoopNote([{ role: "user" }, { role: "assistant" }])).toBeNull();
  });

  it("keys a call by its tool and exact arguments", () => {
    expect(callLoopKey({ function: { name: "shell", arguments: "{}" } })).toBe("shell|{}");
    expect(callLoopKey({ function: { name: "shell" } })).toBe("shell|");
  });
});

describe("collapseExactRepeatedToolReply", () => {
  const tools = [{ function: { name: "bash" } }];
  const call = "```bash\nls -la\n```";

  it("collapses two byte-identical copies of a tool call into one", () => {
    expect(collapseExactRepeatedToolReply(`${call}${call}`, tools)).toBe(call);
    const withProse = `Let me look.\n${call}\n`;
    expect(collapseExactRepeatedToolReply(`${withProse}${withProse}`, tools)).toBe(withProse);
  });

  it("leaves doubled prose, odd lengths and near-copies alone", () => {
    expect(collapseExactRepeatedToolReply("Yes.Yes.", tools)).toBe("Yes.Yes.");
    expect(collapseExactRepeatedToolReply(`${call}${call}x`, tools)).toBe(`${call}${call}x`);
    // Same length, one character apart: the halves are not identical.
    const near = call.replace("ls -la", "ls -lb");
    expect(near.length).toBe(call.length);
    expect(collapseExactRepeatedToolReply(`${call}${near}`, tools)).toBe(`${call}${near}`);
  });

  it("only collapses when the half is a call to a tool this request offered", () => {
    expect(collapseExactRepeatedToolReply(`${call}${call}`, [{ function: { name: "read_file" } }])).toBe(`${call}${call}`);
    expect(collapseExactRepeatedToolReply(`${call}${call}`, undefined)).toBe(`${call}${call}`);
  });
});

describe("isNoOpShellCommand", () => {
  it("recognises calls that do nothing", () => {
    for (const command of ["true", "false", ":", "echo", "echo done", 'echo "all set"', "echo done && true", "echo a; echo b", "true\necho done", "# nothing to do"]) {
      expect(isNoOpShellCommand(command), command).toBe(true);
    }
  });

  it("leaves real commands alone", () => {
    for (const command of ["ls -la", "echo hi > out.txt", "pytest -q", "git status", "printf '%s' x | wc -c", "npm test && echo done", ""]) {
      expect(isNoOpShellCommand(command), command).toBe(false);
    }
  });
});
