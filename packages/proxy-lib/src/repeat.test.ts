import { describe, expect, it } from "vitest";
import { callLoopKey, callLoopNote } from "./repeat.js";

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
