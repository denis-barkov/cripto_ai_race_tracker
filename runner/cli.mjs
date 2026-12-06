import { setTimeout as delay } from 'node:timers/promises';
import { spawnSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { scheduleAt } from '../config/publication.mjs';
import { loadEnvironment } from './environment.mjs';
import { fixtureFetch } from './fixtures.mjs';
import { atomicWrite, publish, releaseRoot } from './publication.mjs';

const [command, environment] = process.argv.slice(2);
const mode = command === 'fixture' ? 'fixture' : 'live';

async function run() {
  const env = mode === 'fixture' ? {} : await loadEnvironment(environment);
  if (environment === 'prod' && !env.GOOGLE_FORM_ID) throw new Error('production_google_configuration_required');
  const result = await publish({ root: releaseRoot(environment, mode), mode, env, fetcher: mode === 'fixture' ? fixtureFetch : fetch });
  if (environment === 'local') {
    await mkdir('.race/local', { recursive: true });
    await atomicWrite('.race/local/selection', mode);
  }
  console.log(JSON.stringify({ event: 'run_completed', environment, mode, release: result.manifest.release, changed: result.changed }));
}

try {
  if (!['live', 'fixture', 'schedule'].includes(command) || !['local', 'prod'].includes(environment) ||
      command === 'fixture' && environment !== 'local') throw new Error('invalid_runner_arguments');
  if (command !== 'schedule') {
    await run();
  } else {
    while (true) {
      try {
        await run();
        const result = environment === 'prod'
          ? spawnSync(process.execPath, ['scripts/deploy.mjs', 'prod'], { stdio: 'inherit' })
          : spawnSync('make', ['build'], { stdio: 'inherit' });
        if (result.status !== 0) throw new Error('scheduled_publish_failed');
      } catch {
        console.error(JSON.stringify({ event: 'scheduled_run_failed', severity: 'error', environment }));
      }
      const now = new Date();
      await delay(Date.parse(scheduleAt(now).next) - now.getTime());
    }
  }
} catch (error) {
  const reason = /^[a-z_]+$/.test(error.message) ? error.message : 'unexpected_failure';
  console.error(JSON.stringify({ event: 'run_failed', severity: 'error', reason }));
  process.exitCode = 1;
}
