import { describe, it, expect, beforeEach } from "vitest";
import { noteMeteredAllowances, quotaSnapshot, resetQuotaState } from "./quota.js";
import { notePriorityAccessExhausted, resetPriorityAccessState } from "./priority-access.js";

describe("quota snapshot", () => {
  beforeEach(() => {
    resetQuotaState();
    resetPriorityAccessState();
  });

  it("reports nothing observed as null or empty, never a number it did not see", () => {
    const snapshot = quotaSnapshot(new Date("2026-12-01T10:00:00Z"));
    expect(snapshot.object).toBe("quota");
    expect(snapshot.as_of).toBe("2026-12-01T10:00:00.000Z");
    expect(snapshot.priority_access).toEqual({});
    expect(snapshot.metered).toBeNull();
    expect(snapshot.metered_observed_at).toBeNull();
    expect(snapshot.exhausted).toEqual([]);
  });

  it("keeps the last metering map and one reading per budget it carried", () => {
    noteMeteredAllowances(
      { ClaudeOpusQueryDaily: 39, ClaudeOpusQuery75: 74, ClaudeSonnet55QueryDaily: 80 },
      new Date("2026-12-01T10:00:00Z"),
    );
    const snapshot = quotaSnapshot(new Date("2026-12-01T10:05:00Z"));
    expect(snapshot.metered).toEqual({
      ClaudeOpusQueryDaily: 39,
      ClaudeOpusQuery75: 74,
      ClaudeSonnet55QueryDaily: 80,
    });
    expect(snapshot.metered_observed_at).toBe("2026-12-01T10:00:00.000Z");
    expect(snapshot.priority_access.opus).toEqual({
      label: "Opus",
      daily: 39,
      weekly: 74,
      observed_at: "2026-12-01T10:00:00.000Z",
    });
    // A budget the map named only half of keeps the other side null, not zero.
    expect(snapshot.priority_access["sonnet-5.5"]).toEqual({
      label: "Sonnet 5.5",
      daily: 80,
      weekly: null,
      observed_at: "2026-12-01T10:00:00.000Z",
    });
    expect(snapshot.priority_access["gpt-6.2-sol"]).toBeUndefined();
  });

  it("ignores an empty or absent metering map", () => {
    noteMeteredAllowances(null, new Date("2026-12-01T10:00:00Z"));
    noteMeteredAllowances({}, new Date("2026-12-01T10:00:00Z"));
    const snapshot = quotaSnapshot(new Date("2026-12-01T10:00:00Z"));
    expect(snapshot.metered).toBeNull();
    expect(snapshot.priority_access).toEqual({});
  });

  it("lists a wall while it lasts and drops it once its reset has passed", () => {
    notePriorityAccessExhausted(
      "opus",
      { window: "day", model: "Opus", resetsAt: new Date("2026-12-02T00:00:00Z"), message: "used your priority access" },
      new Date("2026-12-01T10:00:00Z"),
    );
    const during = quotaSnapshot(new Date("2026-12-01T23:00:00Z"));
    expect(during.exhausted).toEqual([
      { key: "opus", window: "day", model: "Opus", resets_at: "2026-12-02T00:00:00.000Z" },
    ]);
    const after = quotaSnapshot(new Date("2026-12-02T00:01:00Z"));
    expect(after.exhausted).toEqual([]);
  });
});
