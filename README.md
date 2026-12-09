# Long-Tail Lens 🔎

A Solana long-tail screener with a decision log — built for the **Superteam Earn × CoinGecko "Long Tail" hackathon, Trading & Financial Markets track**.

It pulls live Solana pool data from the CoinGecko API, scores every pool 0–100 with a transparent rule set, and shows **why** each pool passed or failed — a decision log, not just a ranking. The point: help a trader find, size, and manage long-tail positions without hiding the reasoning.

## What it does

- Fetches Solana onchain pools from CoinGecko (`trending_pools`; with an Analyst/Pro key also `new_pools`; pool OHLCV verified working too).
- Scores each pool on six rules: liquidity (25), turnover (20), momentum (20), age (15), size (10), activity (10).
- Assigns a verdict: **≥75 WATCH · 55–74 MONITOR · <55 SKIP**, plus data-driven risk flags (thin liquidity, volume spikes, parabolic moves, brand-new pools, stretched FDV).
- Renders a single self-contained dashboard (`dashboard/index.html`, board data embedded — opens by double-click, no server needed).

## Run it

```bash
node --version   # 20+
npm run build            # fetch fresh data, score, render dashboard
npm run build:offline    # score from cached data/raw, render dashboard
```

With a CoinGecko API key (unlocks `new_pools`; pool OHLCV verified working too):

```bash
COINGECKO_API_KEY=<key> npm run build
# Pro-plan keys: COINGECKO_API_KEY_TYPE=pro
```

Never commit a key. The fetcher reads it only from the environment.

## Scoring (v1.0.0)

| Rule | Weight | Top band |
|---|---|---|
| Liquidity | 25 | ≥$500k reserve |
| Turnover (24h vol ÷ liquidity) | 20 | ≥3x |
| Momentum (24h change) | 20 | −5%…+50% steady |
| Age | 15 | 14–60 days |
| Size (FDV) | 10 | $5M–$50M |
| Activity (24h trades) | 10 | ≥2,000 trades |

Every point is explained in each pool's decision log in the dashboard. No black box.

## Solana integration

The product is built on Solana onchain data end to end: pool addresses, token mints, reserves, volumes and prices all come from CoinGecko's Solana network feed. The dashboard links each pool by its onchain address. (The public Solana RPC endpoint was unreachable from the build machine, so onchain reads go through CoinGecko's indexed Solana data instead of a direct RPC call — noted as a known limit, not a hidden one.)

## Known limits

- **Free tier:** without an API key, CoinGecko gates `new_pools` and OHLCV (401). The free build runs on `trending_pools` (20 pools) only. With the complimentary Analyst key (claimed 2026-12-10, valid to 2026-12-31), `new_pools` unlocks and OHLCV works. Note: there is no onchain `top_gainers` endpoint — it returns 404 on the Pro API; the gainers endpoint is `/coins/top_gainers_losers` (coin-level, not pools).
- **Sample bias:** trending pools are already active pools — the screener ranks *within* the trending set; it does not scan the whole long tail without a key.
- **Not financial advice.** Screen, then verify the token yourself before any trade.

## Submission checklist

- [x] Working product + README a judge can run (`npm run build`)
- [ ] Public GitHub repo (create `crick137/long-tail-lens`, push this folder)
- [ ] Demo video ≤ 3 min (record the dashboard + one scoring walkthrough)
- [x] Claim Analyst API key — claimed 2026-12-10, verified live, build re-run with real data (trending + new pools)
- [ ] Submit on Superteam Earn before **2026-12-15 23:59 UTC** (2026-12-16 07:59 CST)
- [x] Team names on X — @i_rick27971

## Files

```
src/fetch.mjs        CoinGecko client (free tier + optional key)
src/score.mjs        rule-based scorer + decision log
src/build.mjs        fetch → score → render dashboard
dashboard/template.html   dashboard template (board JSON embedded at build)
dashboard/index.html      generated dashboard (open this)
data/raw/            raw CoinGecko responses (cached)
data/board.json      scored board
docs/SUBMISSION_DRAFT.md  submission copy for Superteam Earn
```

## Data

CoinGecko API — onchain networks/solana. Screens must carry CoinGecko attribution where the data is shown; the dashboard credits CoinGecko as the data source.
