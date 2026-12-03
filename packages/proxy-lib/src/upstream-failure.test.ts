import { describe, it, expect } from "vitest";
import { upstreamFailureReason } from "./handler.js";

describe("upstreamFailureReason", () => {
  it("classifies the shapes an upstream failure can arrive in", () => {
    expect(upstreamFailureReason(new Error("WebSocket timeout after 30000 ms"))).toBe("timeout");
    expect(upstreamFailureReason(new Error("the operation was aborted"))).toBe("timeout");
    expect(upstreamFailureReason(new Error("401 Unauthorized: invalid token"))).toBe("auth");
    expect(upstreamFailureReason(new Error("MSAL silent refresh failed"))).toBe("auth");
    expect(upstreamFailureReason(new Error("socket hang up"))).toBe("network");
    expect(upstreamFailureReason(new Error("read ECONNRESET"))).toBe("network");
    expect(upstreamFailureReason(new Error("PerUserThrottled"))).toBe("throttle");
    expect(upstreamFailureReason(new Error("M365 answered 503"))).toBe("upstream");
    expect(upstreamFailureReason(new Error("something odd happened"))).toBe("other");
    expect(upstreamFailureReason(undefined)).toBe("other");
    expect(upstreamFailureReason("plain string failure")).toBe("other");
  });

  it("returns only its own vocabulary, never the message", () => {
    const secret = "Bearer SECRET-TOKEN-12345 rejected";
    const reason = upstreamFailureReason(new Error(secret));
    expect(reason).toBe("auth");
    expect(reason).not.toContain("SECRET");
    const allowed = new Set(["timeout", "auth", "network", "throttle", "upstream", "other"]);
    for (const input of ["x timeout", "x 401", "x reset", "x 429", "x 502", "x"]) {
      expect(allowed.has(upstreamFailureReason(new Error(input)))).toBe(true);
    }
  });
});
