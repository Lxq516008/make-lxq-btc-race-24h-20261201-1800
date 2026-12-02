# Long Ember: a hold-and-guard cbBTC bot for the 24h race

[![BTC 24h race](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![Rank](https://make.fun/badge/btc-race-24h-20261201-1800/Lxq516008/make-lxq-btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![Reward](https://make.fun/badge/btc-race-24h-20261201-1800/Lxq516008/make-lxq-btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

An entry for make.fun's `btc-race-24h-20261201-1800`: a bot that trades Coinbase Wrapped BTC (cbBTC) against USDC on 1-minute bars in
the bars-replay/v1 harness, with 1,000 USDC of paper money, raced over the 24 hours after the deadline.
Node 22, no dependencies: `node main.ts` speaks the protocol through the kit's SDK shim
(`vendor/makefun-bars.ts`, an unmodified copy).

## Idea

A full round trip on this pool costs about 26 bps (fees, slippage and impact), while a 1-minute move is a few
bps, so frequent trading mostly pays the pool. Long Ember keeps turnover near zero:

1. **Core**: on the first batch it buys 99.37% of equity in cbBTC and holds it.
2. **Crash guard** (`src/guard.ts`): if the close falls 4.5% below the best close since entry, it sells everything;
   it buys back once the close rebounds 1.2% off the lowest close since the exit. After 3 guard exits it stays in
   cash for the rest of the window, so a choppy day cannot bleed it through repeated round trips.
3. The replay sells whatever is held at the last close.

Everything is integer (bigint) arithmetic on the harness's values, with no clock and no randomness, so both
graded executions produce the same action log.

## Dev window (local grade)

`node cli/makefun.mjs grade-local --kit . --bot <repo> --driver process`: net PnL **+25.11 USDC** (2.51%), 1 trade,
max drawdown 1.93%, guardrails met. The dev window only decides whether the bot races (it must be profitable);
the ranking comes from the unseen race window, where the result mostly follows BTC's direction.

## Files

- `main.ts`: protocol loop, order sizing and fill bookkeeping
- `src/guard.ts`: the hold / crash-guard decision rules
- `vendor/makefun-bars.ts`: the kit's TypeScript SDK shim, byte for byte

## License

MIT, see [LICENSE](LICENSE).
