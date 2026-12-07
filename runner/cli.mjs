import { setTimeout as delay } from 'node:timers/promises';
import { spawnSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { scheduleAt } from '../config/publication.mjs';
import { loadEnvironment } from './environment.mjs';
import { fixtureFetch } from './fixtures.mjs';
import { deployPages } from '../scripts/deploy.mjs';
import { atomicWrite, publish, releaseRoot, withCycleLock } from './publication.mjs';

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

async function cycle(env) {
  await withCycleLock(async () => {
    const release = await run(env);
    if (environment === 'prod' && (scheduled || command === 'refresh')) {
      const lastDeployed = await readFile(join(releaseRoot(environment, mode), 'private', 'last-deployed'), 'utf8')
        .catch(error => { if (error.code !== 'ENOENT') throw error; });
      if (lastDeployed !== release) await deployPages(env);
      return;
    }
    const build = spawnSync('make', ['build', 'ENVIRONMENT=' + environment], { stdio: 'inherit' });
    if (build.status !== 0) throw new Error('local_build_failed');
  });
}

try {
  if (!['live', 'fixture', 'refresh', 'schedule'].includes(command) || !['local', 'prod'].includes(environment) ||
      command === 'fixture' && environment !== 'local' || command === 'refresh' && environment !== 'prod') throw new Error('invalid_runner_arguments');
  let env = mode === 'fixture' ? {} : await loadEnvironment(environment);
  if (!scheduled) {
    await cycle(env);
  } else {
    const shutdown = new AbortController();
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => shutdown.abort());
    while (!shutdown.signal.aborted) {
      try {
        env = await loadEnvironment(environment);
        await cycle(env);
      } catch (error) {
        console.error(JSON.stringify({ event: 'scheduled_run_failed', severity: 'error', environment, reason: safeReason(error) }));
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
  const reason = safeReason(error);
  console.error(JSON.stringify({ event: 'run_failed', severity: 'error', reason }));
  process.exitCode = 1;
}

function safeReason(error) {
  if (error.code === 'ERR_ASSERTION') return 'production_verification_failed';
  if (/^(?:[a-z_]+|Cloudflare [a-z ]+ failed \(HTTP [\d, a-z]+\))$/.test(error.message)) return error.message;
  return 'unexpected_failure';
}
