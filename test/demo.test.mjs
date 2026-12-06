import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { demoSnapshot } from '../runner/demo.mjs';

test('the demo has deterministic, distinct network history and reconciled sample ballots', () => {
  const slot = '2026-12-05T12:00:00.000Z';
  const demo = demoSnapshot(slot);
  assert.deepEqual(demo, demoSnapshot(slot));
  assert.equal(demo.series.bitcoin.length, 12);
  assert.equal(demo.series.ethereum.length, 12);
  assert.equal(demo.series.bitcoin.at(-1).date, '2026-12-05');
  assert.notDeepEqual(demo.series.bitcoin, demo.series.ethereum);
  assert.ok(demo.milestones.every(mark => mark.index < demo.series.bitcoin.length));
  assert.equal(demo.community.history.length, 6);
  for (const day of [{ accounts: demo.community.accounts, outlook: demo.community.distributions[0] }, ...demo.community.history]) {
    assert.equal(day.accounts, day.outlook.reduce((sum, count) => sum + count, 0));
  }
});

test('production asset preparation rejects demo readings even in a release labeled live', async t => {
  const root = await mkdtemp(join(tmpdir(), 'race-demo-isolation-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const prodData = join(root, '.race/prod/live/data');
  const date = '2026-12-05T12:00:00.000Z';
  const id = 'a'.repeat(24);
  await mkdir(join(prodData, 'releases'), { recursive: true });
  await mkdir(join(root, 'site/static'), { recursive: true });
  await writeFile(join(prodData, 'manifest.json'), JSON.stringify({
    schema: 1, mode: 'live', release: id, history: [{ id, date }], nextScheduled: date,
  }));
  await writeFile(join(prodData, 'releases', id + '.json'), JSON.stringify({ schema: 1, mode: 'live', demo: demoSnapshot(date) }));
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/assets.mjs', import.meta.url)), 'prod'], { cwd: root, encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /invalid_release/);
});
