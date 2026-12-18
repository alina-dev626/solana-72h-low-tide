# Low Tide Ledger

![make.fun](https://make.fun/badge/u-tidy-panda-57-1115-free-solana-e325f39e.svg)
![rank](https://make.fun/badge/u-tidy-panda-57-1115-free-solana-e325f39e/alina-dev626/solana-72h-low-tide/rank.svg)
![reward](https://make.fun/badge/u-tidy-panda-57-1115-free-solana-e325f39e/alina-dev626/solana-72h-low-tide/reward.svg)

Entry for the [Free Solana Hourly 72h](https://make.fun/bounty/u-tidy-panda-57-1115-free-solana-e325f39e)
on [make.fun](https://make.fun). Paper money only; no real funds are traded.

## Strategy
Cash by default, buy only capitulation: close >=3% below 7 bars ago,
deepest first, max 4 positions of 25% equity. Exit after 8 bars, on a
1% trailing pullback in profit, or at -4%. Drawdown guard deepens and
halves entries; late relaxation meets the 8-trade floor. Deterministic.

## Layout
- `main.ts` — the bot (Node 22, no dependencies).
- `vendor/makefun-bars.ts` — kit bars-replay SDK, vendored unchanged.
## License
MIT — see [LICENSE](LICENSE).
