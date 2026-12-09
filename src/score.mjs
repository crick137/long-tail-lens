// Long-Tail Lens — rule-based scorer + decision log (no dependencies).
// Reads CoinGecko raw pool data, scores every pool 0-100 with a transparent
// rule set, and writes data/board.json. Every point is explained in the
// decision log so a reader (or judge) can audit why a pool passed or failed.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const RAW = join(ROOT, 'data', 'raw');

const SCORING_VERSION = '1.0.0';

function load(name) {
  const file = join(RAW, name);
  if (!existsSync(file)) return [];
  try {
    const json = JSON.parse(readFileSync(file, 'utf8'));
    return json?.data ?? [];
  } catch {
    return [];
  }
}

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function ageDays(createdAt) {
  const t = Date.parse(createdAt);
  if (!t) return null;
  return (Date.now() - t) / 86400000;
}

function band(value, bands) {
  // bands: [[min, points], ...] descending; first match wins.
  for (const [min, pts] of bands) if (value >= min) return pts;
  return 0;
}

function scorePool(pool) {
  const a = pool.attributes || {};
  const vol = a.volume_usd || {};
  const chg = a.price_change_percentage || {};
  const tx = a.transactions || {};
  const tx24 = tx.h24 || {};

  const fdv = num(a.fdv_usd);
  const liq = num(a.reserve_in_usd);
  const vol24 = num(vol.h24);
  const chg24 = num(chg.h24, null);
  const age = ageDays(a.pool_created_at);
  const buys = num(tx24.buys);
  const sells = num(tx24.sells);
  const txCount = buys + sells;

  const turnover = liq > 0 ? vol24 / liq : 0; // 24h volume / liquidity
  const volFdv = fdv > 0 ? vol24 / fdv : 0;

  const log = [];
  let score = 0;

  // 1. Liquidity — can you get out? (25)
  const pLiq = band(liq, [[500000, 25], [200000, 20], [100000, 14], [50000, 9], [20000, 5]]);
  score += pLiq;
  log.push({ rule: 'liquidity', points: pLiq, max: 25, note: `liquidity $${Math.round(liq).toLocaleString()} (reserve_in_usd)` });

  // 2. Turnover — is the pool actually trading vs its size? (20)
  const pTurn = band(turnover, [[3, 20], [1.5, 16], [1, 11], [0.5, 6], [0.2, 3]]);
  score += pTurn;
  log.push({ rule: 'turnover', points: pTurn, max: 20, note: `24h volume / liquidity = ${turnover.toFixed(2)}x` });

  // 3. Momentum — healthy move, not parabolic, not collapsing (20)
  let pMom = 0; let momNote = '';
  if (chg24 === null) { pMom = 10; momNote = 'no 24h change data'; }
  else if (chg24 >= -5 && chg24 <= 50) { pMom = 20; momNote = `24h ${chg24.toFixed(1)}% — steady move`; }
  else if (chg24 > 50 && chg24 <= 150) { pMom = 14; momNote = `24h +${chg24.toFixed(1)}% — strong, warming up`; }
  else if (chg24 > 150 && chg24 <= 300) { pMom = 10; momNote = `24h +${chg24.toFixed(1)}% — hot, possibly overheated`; }
  else if (chg24 > 300) { pMom = 5; momNote = `24h +${chg24.toFixed(1)}% — parabolic, high reversal risk`; }
  else if (chg24 >= -10) { pMom = 10; momNote = `24h ${chg24.toFixed(1)}% — mild dip`; }
  else if (chg24 >= -30) { pMom = 6; momNote = `24h ${chg24.toFixed(1)}% — cooling off`; }
  else { pMom = 0; momNote = `24h ${chg24.toFixed(1)}% — sharp drop`; }
  score += pMom;
  log.push({ rule: 'momentum', points: pMom, max: 20, note: momNote });

  // 4. Age — too new is rug risk, too old is not "long tail" anymore (15)
  let pAge = 0; let ageNote = '';
  if (age === null) { pAge = 5; ageNote = 'pool age unknown'; }
  else if (age >= 14 && age <= 60) { pAge = 15; ageNote = `${age.toFixed(1)} days old — established but still early`; }
  else if ((age >= 7 && age < 14) || (age > 60 && age <= 120)) { pAge = 12; ageNote = `${age.toFixed(1)} days old`; }
  else if (age >= 3) { pAge = 8; ageNote = `${age.toFixed(1)} days old — very new`; }
  else if (age >= 1) { pAge = 5; ageNote = `${age.toFixed(1)} days old — very new`; }
  else { pAge = 2; ageNote = `${(age * 24).toFixed(1)} hours old — brand new, highest risk`; }
  if (age !== null && age > 120) { pAge = 10; ageNote = `${age.toFixed(0)} days old — mature, less upside`; }
  score += pAge;
  log.push({ rule: 'age', points: pAge, max: 15, note: ageNote });

  // 5. Size — FDV sweet spot for the long tail (10)
  let pSize = 0; let sizeNote = '';
  if (fdv >= 5e6 && fdv <= 5e7) { pSize = 10; sizeNote = `FDV $${(fdv / 1e6).toFixed(2)}M — long-tail sweet spot`; }
  else if ((fdv >= 1e6 && fdv < 5e6) || (fdv > 5e7 && fdv <= 2e8)) { pSize = 8; sizeNote = `FDV $${(fdv / 1e6).toFixed(2)}M`; }
  else if (fdv >= 2e5) { pSize = 5; sizeNote = `FDV $${Math.round(fdv).toLocaleString()}`; }
  else if (fdv > 0) { pSize = 3; sizeNote = `FDV $${Math.round(fdv).toLocaleString()} — micro-cap`; }
  else { pSize = 0; sizeNote = 'FDV unknown'; }
  if (fdv > 2e8) { pSize = 5; sizeNote = `FDV $${(fdv / 1e6).toFixed(0)}M — large, less long-tail`; }
  score += pSize;
  log.push({ rule: 'size', points: pSize, max: 10, note: sizeNote });

  // 6. Activity — real traders, not just volume (10)
  const pAct = band(txCount, [[2000, 10], [1000, 8], [500, 6], [100, 4], [20, 2]]);
  score += pAct;
  log.push({ rule: 'activity', points: pAct, max: 10, note: `${txCount} trades in 24h (${buys} buys / ${sells} sells)` });

  // Risk flags (data-driven, no claims beyond the numbers)
  const flags = [];
  if (liq > 0 && liq < 10000) flags.push('thin liquidity (< $10k) — exits may slip badly');
  if (liq > 0 && turnover > 10) flags.push('volume > 10x liquidity — spike, check for wash trading');
  if (chg24 !== null && chg24 > 300) flags.push('parabolic +300% in 24h — reversal risk');
  if (age !== null && age < 1) flags.push('pool less than a day old — rug risk, verify the token first');
  if (fdv > 0 && liq > 0 && fdv / liq > 50) flags.push('FDV is >50x liquidity — thin market for its size');
  if (txCount > 0 && buys === 0) flags.push('no buys in 24h — one-sided flow');

  const verdict = score >= 75 ? 'WATCH' : score >= 55 ? 'MONITOR' : 'SKIP';

  return {
    pool_address: a.address || pool.id || '',
    name: a.name || 'unknown',
    base_token_address: pool.relationships?.base_token?.data?.id?.replace(/^solana_/, '') || '',
    quote: (a.name || '').split(' / ')[1] || '',
    price_usd: num(a.base_token_price_usd),
    fdv_usd: fdv,
    market_cap_usd: num(a.market_cap_usd),
    liquidity_usd: liq,
    volume_24h_usd: vol24,
    price_change_24h_pct: chg24,
    pool_created_at: a.pool_created_at || null,
    age_days: age === null ? null : Number(age.toFixed(2)),
    trades_24h: txCount,
    buys_24h: buys,
    sells_24h: sells,
    turnover_24h: Number(turnover.toFixed(2)),
    volume_to_fdv: Number(volFdv.toFixed(3)),
    score,
    verdict,
    flags,
    decision_log: log,
  };
}

function main() {
  const sources = [
    ['trending_pools.json', 'trending'],
    ['new_pools.json', 'new'],
    ['top_gainers.json', 'top_gainer'],
  ];
  const seen = new Map();
  const sourceCounts = {};
  for (const [file, tag] of sources) {
    const items = load(file);
    sourceCounts[tag] = items.length;
    for (const it of items) {
      const addr = it?.attributes?.address || it?.id;
      if (!addr || seen.has(addr)) continue;
      seen.set(addr, { pool: it, sources: [tag] });
    }
  }
  // Tag pools found in multiple sources (only possible when a key is set).
  for (const [file, tag] of sources) {
    for (const it of load(file)) {
      const addr = it?.attributes?.address || it?.id;
      const entry = seen.get(addr);
      if (entry && !entry.sources.includes(tag)) entry.sources.push(tag);
    }
  }

  const pools = [...seen.values()].map(({ pool, sources: srcs }) => {
    const scored = scorePool(pool);
    scored.sources = srcs;
    return scored;
  }).sort((x, y) => y.score - x.score);

  const board = {
    generated_at: new Date().toISOString(),
    scoring_version: SCORING_VERSION,
    data_source: 'CoinGecko API — onchain networks/solana (trending_pools; new_pools + top_gainers when an API key is set)',
    source_counts: sourceCounts,
    pools,
    summary: {
      total: pools.length,
      watch: pools.filter((p) => p.verdict === 'WATCH').length,
      monitor: pools.filter((p) => p.verdict === 'MONITOR').length,
      skip: pools.filter((p) => p.verdict === 'SKIP').length,
    },
  };

  writeFileSync(join(ROOT, 'data', 'board.json'), JSON.stringify(board, null, 2));
  console.log(`Scored ${pools.length} pools → data/board.json`);
  console.log('rank  score  verdict   name');
  pools.forEach((p, i) => {
    console.log(`${String(i + 1).padStart(4)}  ${String(p.score).padStart(5)}  ${p.verdict.padEnd(7)}  ${p.name}`);
  });
}

main();
