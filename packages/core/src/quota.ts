// What the proxy has actually been told about the account's allowances.
//
// Every number here came off an upstream frame: `throttling.metering` on a
// turn's final item (`{budget: remainingAllowance}`) and M365's own
// priority-access refusals. Nothing is estimated — a budget that was never
// observed is null, and a map that never arrived is null, so a reader can tell
// "no allowance left" from "no reading yet" (Decision 2, and Phase 3's finding
// that upstream exposes no token counts).

import {
  METERED_BUDGETS,
  listActivePriorityAccessExhaustions,
  meteredAllowance,
  type MeteredBudget,
  type PriorityAccessWindow,
} from "./priority-access.js";

/** The last allowances seen for one metered budget. */
export interface PriorityAccessReading {
  /** The upstream's own name for the budget ("Opus", "Sonnet 5.5", …). */
  label: string;
  /** Turns left today, or null when the map carried no daily key. */
  daily: number | null;
  /** Turns left this week, or null when the map carried no weekly key. */
  weekly: number | null;
  /** When this reading arrived (ISO 8601, UTC). */
  observed_at: string;
}

/** A wall that is in force right now: every turn on that budget is refused. */
export interface QuotaExhaustion {
  /** The key the handler records it under (a budget, a model, or the account). */
  key: string;
  window: PriorityAccessWindow;
  model?: string;
  scope?: "account";
  /** When the budget refills (ISO 8601, UTC). */
  resets_at: string;
}

export interface QuotaSnapshot {
  object: "quota";
  /** When this snapshot was taken (ISO 8601, UTC). */
  as_of: string;
  priority_access: Record<string, PriorityAccessReading>;
  /** The last `throttling.metering` map, verbatim: budget key → remaining. */
  metered: Record<string, number> | null;
  metered_observed_at: string | null;
  exhausted: QuotaExhaustion[];
}

const readings = new Map<string, PriorityAccessReading>();
let metered: Record<string, number> | null = null;
let meteredObservedAt: string | null = null;

/**
 * Record a turn's `throttling.metering` map.
 *
 * The map is kept whole (it is the upstream's own vocabulary: metered budgets
 * and the other keys it reports), and each budget the map names gets a reading
 * with its missing side left null rather than filled in.
 */
export function noteMeteredAllowances(map: Record<string, number> | null, now: Date = new Date()): void {
  if (!map || Object.keys(map).length === 0) return;
  metered = { ...map };
  meteredObservedAt = now.toISOString();
  for (const budget of Object.keys(METERED_BUDGETS) as MeteredBudget[]) {
    const left = meteredAllowance(map, budget);
    if (!left) continue;
    readings.set(budget, {
      label: METERED_BUDGETS[budget].label,
      daily: left.daily ?? null,
      weekly: left.weekly ?? null,
      observed_at: meteredObservedAt,
    });
  }
}

/** The counters as they stand, with expired walls dropped. */
export function quotaSnapshot(now: Date = new Date()): QuotaSnapshot {
  const priorityAccess: Record<string, PriorityAccessReading> = {};
  for (const [budget, reading] of readings) priorityAccess[budget] = { ...reading };
  return {
    object: "quota",
    as_of: now.toISOString(),
    priority_access: priorityAccess,
    metered: metered ? { ...metered } : null,
    metered_observed_at: meteredObservedAt,
    exhausted: listActivePriorityAccessExhaustions(now).map(({ key, exhaustion }) => ({
      key,
      window: exhaustion.window,
      ...(exhaustion.model ? { model: exhaustion.model } : {}),
      ...(exhaustion.scope ? { scope: exhaustion.scope } : {}),
      resets_at: exhaustion.resetsAt.toISOString(),
    })),
  };
}

/** Forget every reading. For tests. */
export function resetQuotaState(): void {
  readings.clear();
  metered = null;
  meteredObservedAt = null;
}
