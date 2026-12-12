# Token Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/luu15455a/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/luu15455a/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Which protocol launches the next token worth farming? A radar over a sealed snapshot of
every protocol DefiLlama tracks (758 protocols, fetched 2026-11-14): it ranks every
protocol that records no token and is not a wrapped, staked or bridged product of one
that trades (198 rows, the whole 40-protocol watchlist included, at any size), prices
each launch off the market itself — the median market-cap / TVL of the live tokens in
the same category, winsorised and shrunk toward the global median by sample size — and
shows an interquartile value range, a 0–100 signal score and an eight-step farm plan
with capital, gas and weeks for every row.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input kit/input/snapshot.json
```

Node 22.18 or later (Node 24 works). No install, no network, standard library only.
`main.ts` reads the sealed snapshot, writes `out/board.json` (198 rows: every rankable
pre-token protocol, the whole 40-protocol watchlist included),
`out/data.js` for the dashboard, copies `dashboard/` and `screenshots/` into `out/`,
and writes `out/dossier.json` with the vendored make.fun library.

Open `out/dashboard/index.html` in a browser. The board is searchable, filterable by
category, chain, minimum TVL, watchlist and 7-day growth, sortable by implied value,
signal, value per farm dollar, TVL, growth and age, and every row opens a detail view
with its whole equation, value range and farm plan. The Method tab explains the model
and lets you move its growth weight and multiple scale to see the board re-rank live.

## Model (radar-3)

`implied = TVL × comparable multiple × growth × maturity × breadth`

- **Coverage**: the house watchlist exclusion rule at every size — no bridge, liquid
  staking/restaking or CEX category, no wrapped/staked/staking name, no version pool,
  no exchange product. 758 tracked → 342 record no token → 144 products set aside →
  198 ranked.
- **Comparable multiple**: median market-cap / TVL of the live-token protocols in the
  same category, ratios winsorised to 0.01–3×, shrunk in log space toward the global
  median (k = 4 pseudo-observations), clamped to 0.03–1.50. The category interquartile
  band, shrunk the same way, gives each row a low–high range.
- **Growth**: 7-day TVL change clamped to −60%…+120%, weighted 0.5.
- **Maturity**: 0.6 for a new protocol, rising to 1.00 at 3 years old.
- **Breadth**: +2% per extra chain, up to 1.10×.
- **Signal**: 0–100 from growth, maturity, breadth and comparable confidence.
- **Farm plans**: eight steps derived from category, chains, TVL, age and momentum —
  capital tier, chain-priced gas, a category second action, a two-chain split, a
  weekly cadence, an exit rule and a total budget.

No protocol name is special-cased. Implied values are a model's estimate from public
TVL and live-token comparables — not a price, not financial advice, and no token here
is promised to launch.

## Layout

- `main.ts` — the program (Node 22, standard library only)
- `lib/model.ts` — the model: snapshot parsing, comparables, ranking, farm plans
- `vendor/makefun-board.ts` — make.fun's dossier library, copied from the kit
- `dashboard/` — the static page (index.html, app.css, app.js; renders with no network)
- `screenshots/` — the board, a protocol detail view, a filtered view
- `tools/shot.mjs` — dev tooling: headless-Chromium screenshots of the dashboard
- `kit/` — the competition kit (reference; the sealed snapshot lives in `kit/input/`)

---

<sub>Entered on [make.fun](https://make.fun/?ref={referral_code}&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
