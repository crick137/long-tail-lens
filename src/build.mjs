// Long-Tail Lens — build runner.
//   node src/build.mjs            fetch fresh data, score, render dashboard
//   node src/build.mjs --offline  score from cached data/raw, render dashboard
// The dashboard is a single self-contained file (board data embedded), so it
// opens by double-click and works for a judge with no server.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const args = new Set(process.argv.slice(2));

function run(script, label) {
  console.log(`\n== ${label} ==`);
  const r = spawnSync('node', [join(__dirname, script)], { stdio: 'inherit', cwd: ROOT });
  if (r.status !== 0) {
    console.error(`${label} failed (exit ${r.status})`);
    process.exit(r.status ?? 1);
  }
}

function renderDashboard() {
  console.log('\n== render dashboard ==');
  const board = JSON.parse(readFileSync(join(ROOT, 'data', 'board.json'), 'utf8'));
  const template = readFileSync(join(ROOT, 'dashboard', 'template.html'), 'utf8');
  const html = template.replace('__BOARD_JSON__', JSON.stringify(board));
  mkdirSync(join(ROOT, 'dashboard'), { recursive: true });
  writeFileSync(join(ROOT, 'dashboard', 'index.html'), html);
  console.log(`dashboard/index.html written (${board.pools.length} pools, ${board.summary.watch} WATCH / ${board.summary.monitor} MONITOR / ${board.summary.skip} SKIP)`);
}

if (!args.has('--offline')) run('fetch.mjs', 'fetch CoinGecko data');
else console.log('Offline mode: using cached data/raw');
run('score.mjs', 'score pools');
renderDashboard();
console.log('\nDone. Open dashboard/index.html to view the board.');
