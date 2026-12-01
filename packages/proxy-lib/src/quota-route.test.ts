import { describe, it, expect, beforeEach } from "vitest";
import { buildQuotaPayload, createApp } from "./index.js";
import { noteMeteredAllowances, resetQuotaState } from "@m365-copilot/core";

describe("GET /v1/quota", () => {
  beforeEach(() => resetQuotaState());

  it("answers 200 with the counters the proxy has observed, and nulls before any", async () => {
    const app = createApp();
    const res = await app.fetch(new Request("http://localhost/v1/quota"));
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.object).toBe("quota");
    expect(body.priority_access).toEqual({});
    expect(body.metered).toBeNull();
    expect(body.exhausted).toEqual([]);
  });

  it("serves the last observed allowances after a turn carries them", async () => {
    noteMeteredAllowances({ ClaudeOpusQueryDaily: 38, ClaudeOpusQuery75: 73 });
    const body = (await buildQuotaPayload()) as any;
    expect(body.priority_access.opus.daily).toBe(38);
    expect(body.priority_access.opus.weekly).toBe(73);
  });

  it("is reachable without a body and rejects a write method", async () => {
    const app = createApp();
    const posted = await app.fetch(new Request("http://localhost/v1/quota", { method: "POST", body: "{}" }));
    expect(posted.status).toBe(404);
  });
});
