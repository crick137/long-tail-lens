# Long Tail submission draft — Long-Tail Lens

**Track:** Trading & Financial Markets with CoinGecko Data
**Deadline:** 2026-12-15 23:59 UTC (2026-12-16 07:59 CST)
**Results:** 2026-12-22

## Project name

Long-Tail Lens

## One-line pitch

A Solana long-tail screener with a decision log — it ranks trending Solana pools and shows, for every pool, exactly why it scored what it did.

## What it does

- Pulls live Solana pool data from the CoinGecko API (trending pools; new pools with an Analyst key; pool OHLCV verified working).
- Scores each pool 0–100 on six transparent rules: liquidity, turnover, momentum, age, FDV size, trading activity.
- Verdicts: WATCH / MONITOR / SKIP, plus data-driven risk flags (thin liquidity, volume spikes, parabolic moves, brand-new pools, stretched FDV).
- Renders a single self-contained dashboard; every score expands into a full decision log.

## Role of the CoinGecko API

Core to the product. All pool data — prices, FDV, reserves, 24h volume, 24h change, pool age, trade counts, token mints — comes from CoinGecko's onchain Solana endpoints. Without CoinGecko data there is no screener; the scoring engine is a layer on top of it.

## How it uses Solana

Built entirely on Solana onchain data: pool addresses, token mints, reserves and volumes from CoinGecko's Solana network feed. The screener only covers Solana pools, and the dashboard identifies every pool by its onchain address.

## Team

- Jiahao Wang (crick137) — builder
- Email: izuowangdaozi@gmail.com

## Links (fill in before submitting)

- Public GitHub repo: https://github.com/crick137/long-tail-lens
- Demo video (≤3 min): TODO — record dashboard walkthrough
- Team names on X: @i_rick27971

## Key dates

- Analyst key access form: claimed 2026-12-10 (key valid to 2026-12-31); build re-run with real data
- Submission: by 2026-12-15 23:59 UTC
- Results: 2026-12-22
