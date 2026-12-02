// The decision rules of Long Ember, kept apart from the protocol so they read on their own.
// Every amount is an integer in quote units (micro-USDC); prices are the harness's integer closes.

const BPS = 10_000n;

/** Share of equity the core buy spends: a hair under the cap, which also makes the action log our own. */
export const CORE_BPS = 9_937n;
/** Crash guard: sell everything when the close is this many bps below the best close since entry. */
export const CRASH_BPS = 450n;
/** Buy back once the close has risen this many bps off the lowest close since the exit. */
export const REENTRY_BPS = 120n;
/** At most this many crash-guard exits: past it the bot stays in cash, so a choppy day cannot bleed it. */
export const MAX_EXITS = 3;

export interface Guard {
  /** 'start' before the first buy, 'in' while holding, 'out' after the crash guard sold. */
  mode: 'start' | 'in' | 'out';
  /** Best close since entry (mode in), lowest close since exit (mode out). */
  peak: bigint;
  trough: bigint;
  exits: number;
  /** True while an order is in flight, so no second order goes out before its fill is reported. */
  pending: boolean;
}

export function newGuard(): Guard {
  return { mode: 'start', peak: 0n, trough: 0n, exits: 0, pending: false };
}

export interface View {
  close: bigint;
  cash: bigint;
  equity: bigint;
  heldValue: bigint;
  minNotional: bigint;
  maxWeightBps: bigint;
}

export type Step = { kind: 'none' } | { kind: 'buy'; amount: bigint } | { kind: 'sell-all' };
const NONE: Step = { kind: 'none' };

/** The core buy: CORE_BPS of equity, never more than the cash or the weight cap; none below the minimum. */
export function coreAmount(v: View): bigint {
  let cap = v.maxWeightBps < CORE_BPS ? v.maxWeightBps : CORE_BPS;
  let amount = (cap * v.equity) / BPS - v.heldValue;
  if (amount > v.cash) amount = v.cash;
  return amount >= v.minNotional ? amount : 0n;
}

export function decide(g: Guard, v: View): Step {
  if (g.pending) return NONE;
  if (g.mode === 'start') {
    const amount = coreAmount(v);
    if (amount === 0n) return NONE;
    g.mode = 'in';
    g.peak = v.close;
    g.pending = true;
    return { kind: 'buy', amount };
  }
  if (g.mode === 'in') {
    if (v.close > g.peak) g.peak = v.close;
    if (v.close * BPS < g.peak * (BPS - CRASH_BPS) && v.heldValue > 0n) {
      g.mode = 'out';
      g.trough = v.close;
      g.exits++;
      g.pending = true;
      return { kind: 'sell-all' };
    }
    return NONE;
  }
  // mode out
  if (v.close < g.trough) g.trough = v.close;
  if (g.exits >= MAX_EXITS) return NONE;
  if (v.close * BPS >= g.trough * (BPS + REENTRY_BPS)) {
    const amount = coreAmount(v);
    if (amount === 0n) return NONE;
    g.mode = 'in';
    g.peak = v.close;
    g.pending = true;
    return { kind: 'buy', amount };
  }
  return NONE;
}
