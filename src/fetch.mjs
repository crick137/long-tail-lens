// Long-Tail Lens — CoinGecko data fetcher (no dependencies, Node 20+).
// Pulls Solana onchain pool data from the CoinGecko API.
// Free (no-key) tier: trending_pools works. With an Analyst/Pro key
// (COINGECKO_API_KEY), new_pools unlocks as well, and pool OHLCV works.
// NOTE (verified 2026-12-10 with a live Analyst key): there is no onchain
// /top_gainers endpoint — GET /onchain/networks/solana/top_gainers returns
// 404 on the Pro API in every parameter variant. The gainers endpoint is
// /coins/top_gainers_losers, which is coin-level, not pools, so it is not
// used here. Never commit a key: read it only from the environment.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const RAW = join(ROOT, 'data', 'raw');
mkdirSync(RAW, { recursive: true });

const KEY = process.env.COINGECKO_API_KEY || '';
const KEY_TYPE = (process.env.COINGECKO_API_KEY_TYPE || 'demo').toLowerCase();
const BASE = KEY_TYPE === 'pro'
  ? 'https://pro-api.coingecko.com/api/v3'
  : 'https://api.coingecko.com/api/v3';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(path, { retries = 1 } = {}) {
  const url = BASE + path;
  const headers = { Accept: 'application/json' };
  if (KEY) headers[KEY_TYPE === 'pro' ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key'] = KEY;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);
    try {
      const res = await fetch(url, { headers, signal: ctrl.signal });
      clearTimeout(timer);
      if (res.status === 429) {
        console.log(`  429 on ${path} — waiting 60s before retry`);
        await sleep(60000);
        continue;
      }
      if (!res.ok) {
        const body = await res.text();
        console.log(`  HTTP ${res.status} on ${path}: ${body.slice(0, 200)}`);
        return null;
      }
      return await res.json();
    } catch (err) {
      clearTimeout(timer);
      console.log(`  fetch error on ${path}: ${err.message}`);
      if (attempt < retries) await sleep(5000);
    }
  }
  return null;
}

function save(name, data) {
  const file = join(RAW, name);
  writeFileSync(file, JSON.stringify(data, null, 2));
  console.log(`  saved ${file} (${(data?.data?.length ?? 0)} items)`);
}

async function main() {
  console.log(`CoinGecko base: ${BASE} (key: ${KEY ? 'set' : 'NOT set — free tier only'})`);
  const fetchedAt = new Date().toISOString();
  const endpoints = {};

  console.log('Fetching trending_pools (Solana)...');
  const trending = await get('/onchain/networks/solana/trending_pools?include=base_token,quote_token,dex');
  if (trending) { save('trending_pools.json', trending); endpoints.trending_pools = 'ok'; }
  else endpoints.trending_pools = 'failed';

  if (KEY) {
    await sleep(2000);
    console.log('Fetching new_pools (Solana)...');
    const fresh = await get('/onchain/networks/solana/new_pools?page=1');
    if (fresh) { save('new_pools.json', fresh); endpoints.new_pools = 'ok'; }
    else endpoints.new_pools = 'failed';

    // No top_gainers fetch: the onchain endpoint does not exist (404, verified
    // 2026-12-10). Trending + new pools are the two live onchain feeds.
  } else {
    console.log('No API key: skipping key-gated endpoints (new_pools).');
    console.log('Claim the free Analyst key via the Long Tail access form before 2026-12-12 23:59 UTC,');
    console.log('then re-run with COINGECKO_API_KEY set to unlock them.');
  }

  writeFileSync(join(ROOT, 'data', 'meta.json'), JSON.stringify(
    { fetched_at: fetchedAt, key_present: Boolean(KEY), key_type: KEY_TYPE, endpoints }, null, 2));
  console.log('Done.');
}

main();
