// Long Ember: a low-turnover cbBTC bot for make.fun's btc-race-24h-20261201-1800.
//
// A full round trip on this pool costs about 26 bps, and a 1-minute move is a few bps, so trading
// often only pays the pool. The bot buys once on the first batch it can, holds through the 24 hours,
// and keeps a wide crash guard (src/guard.ts) that steps aside on a deep fall and steps back in on a
// clear rebound, a few times at most. Pure bigint arithmetic on the harness's own values, no clock and
// no randomness, so two runs give the same action log.

import { runBars, type BarsState, type Batch, type OrderInput } from './vendor/makefun-bars.ts';
import { decide, newGuard } from './src/guard.ts';

const guard = newGuard();
let n = 0;

await runBars({
  onBatch(state: BarsState, batch: Batch): OrderInput[] {
    for (const f of batch.fills) {
      if (f.client_id.startsWith('_')) continue;
      guard.pending = false;
      // A refused order leaves the guard where it was before the order went out.
      // A refused exit does not use up one of the guard's exits; the next batch tries again if still due.
      if (f.status !== 'filled') {
        if (f.side === 'buy') guard.mode = guard.exits === 0 ? 'start' : 'out';
        else { guard.mode = 'in'; guard.exits--; }
      }
    }
    if (state.warmingUp) return [];
    const symbol = state.hello.symbols[0].symbol;
    const close = state.close(symbol);
    if (close === null) return [];
    const held = state.positions.get(symbol)?.qty ?? 0n;
    const step = decide(guard, {
      close,
      cash: state.cash,
      equity: state.equity,
      heldValue: state.value(symbol, held),
      minNotional: BigInt(state.hello.fees.min_notional_quote_units),
      maxWeightBps: BigInt(state.hello.caps.max_weight_bps),
    });
    n++;
    if (step.kind === 'buy') return [{ side: 'buy', symbol, client_id: `ember-buy-${n}`, notional_quote_units: step.amount, max_slippage_bps: 150 }];
    if (step.kind === 'sell-all') return [{ side: 'sell', symbol, client_id: `ember-exit-${n}`, qty: held, max_slippage_bps: 400 }];
    return [];
  },
});
