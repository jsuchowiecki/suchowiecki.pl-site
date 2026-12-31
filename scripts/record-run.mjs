// Runs every check of `npm run verify`, times it and saves the result for the chart of the last run.
// Extra arguments go to Playwright. Nothing is saved when a check fails. RUN_RECORD changes the target file.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const report = join(mkdtempSync(join(tmpdir(), 'run-')), 'report.json');
const steps = [
  { label: 'Formatting', command: ['run', 'format:check'] },
  { label: 'Types', command: ['run', 'typecheck'] },
  { label: 'Build', command: ['run', 'build'] },
  { label: 'Release rules', command: ['run', 'check:dist'] },
  {
    label: 'Browser tests',
    command: ['test', '--', '--reporter=list,json', ...process.argv.slice(2)],
  },
];

const start = performance.now();
const elapsed = () => Math.round(performance.now() - start);
const timed = steps.map(({ label, command }) => {
  const from = elapsed();
  const { status } = spawnSync('npm', command, {
    stdio: 'inherit',
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: report },
  });
  if (status !== 0) {
    console.error(`${label} failed, so the run was not recorded.`);
    process.exit(1);
  }
  return { label, from, to: elapsed() };
});

const { stats } = JSON.parse(readFileSync(report, 'utf8'));
if (stats.unexpected + stats.flaky + stats.skipped > 0) {
  console.error('Some browser tests were flaky or skipped, so the run was not recorded.');
  process.exit(1);
}
const run = { date: new Date().toISOString().slice(0, 10), tests: stats.expected, steps: timed };
writeFileSync(
  process.env.RUN_RECORD ?? 'src/lib/last-run.json',
  `${JSON.stringify(run, null, 2)}\n`,
);
console.log(`Recorded ${run.tests} passed tests in ${(elapsed() / 1000).toFixed(1)} s.`);
