import { setTimeout as delay } from 'node:timers/promises';
import { spawnSync } from 'node:child_process';
import { mkdir, open, readFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { scheduleAt } from '../config/publication.mjs';
import { loadEnvironment } from './environment.mjs';
import { fixtureFetch } from './fixtures.mjs';
import { atomicWrite, publish, releaseRoot } from './publication.mjs';

const [command, environment] = process.argv.slice(2);
const mode = command === 'fixture' ? 'fixture' : 'live';
const scheduled = command === 'schedule';

async function run(env) {
  const result = await publish({ root: releaseRoot(environment, mode), mode, env, fetcher: mode === 'fixture' ? fixtureFetch : fetch });
  if (environment === 'local') {
    await mkdir('.race/local', { recursive: true });
    await atomicWrite('.race/local/selection', mode);
  }
  console.log(JSON.stringify({ event: 'run_completed', environment, mode, release: result.manifest.release, changed: result.changed }));
  return result.manifest.release;
}

async function cycle(env, lastDeployed) {
  // The build output is shared by both environments within a checkout.
  await mkdir('.race', { recursive: true });
  const lock = '.race/cycle.lock';
  const handle = await open(lock, 'wx', 0o600).catch(error => {
    if (error.code === 'EEXIST') throw new Error('another_cycle_is_running');
    throw error;
  });
  try {
    const release = await run(env);
    const deploy = scheduled && environment === 'prod';
    if (deploy && lastDeployed === release) return release;
    const result = deploy
      ? spawnSync(process.execPath, ['scripts/deploy.mjs', 'prod'], { stdio: 'inherit' })
      : spawnSync('make', ['build', 'ENVIRONMENT=' + environment], { stdio: 'inherit' });
    if (result.status !== 0) throw new Error(deploy ? 'scheduled_publish_failed' : 'local_build_failed');
    if (deploy) await atomicWrite(join(releaseRoot(environment, mode), 'private', 'last-deployed'), release);
    return release;
  } finally {
    await handle.close();
    await unlink(lock);
  }
}

try {
  if (!['live', 'fixture', 'schedule'].includes(command) || !['local', 'prod'].includes(environment) ||
      command === 'fixture' && environment !== 'local') throw new Error('invalid_runner_arguments');
  const env = mode === 'fixture' ? {} : await loadEnvironment(environment);
  if (!scheduled) {
    await cycle(env);
  } else {
    const shutdown = new AbortController();
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => shutdown.abort());
    let deployed;
    if (environment === 'prod') {
      deployed = await readFile(join(releaseRoot(environment, mode), 'private', 'last-deployed'), 'utf8')
        .catch(error => { if (error.code !== 'ENOENT') throw error; });
    }
    while (!shutdown.signal.aborted) {
      try {
        deployed = await cycle(env, deployed);
      } catch (error) {
        console.error(JSON.stringify({ event: 'scheduled_run_failed', severity: 'error', environment, reason: /^[a-z_]+$/.test(error.message) ? error.message : 'unexpected_failure' }));
      }
      if (shutdown.signal.aborted) break;
      const now = new Date();
      const next = scheduleAt(now, env.UPDATE_CADENCE_HOURS).next;
      console.log(JSON.stringify({ event: 'scheduled_wait', environment, next }));
      await delay(Date.parse(next) - now.getTime(), null, { signal: shutdown.signal }).catch(error => {
        if (error.name !== 'AbortError') throw error;
      });
    }
  }
} catch (error) {
  const reason = /^[a-z_]+$/.test(error.message) ? error.message : 'unexpected_failure';
  console.error(JSON.stringify({ event: 'run_failed', severity: 'error', reason }));
  process.exitCode = 1;
}
