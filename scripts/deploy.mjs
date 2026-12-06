import { spawnSync } from 'node:child_process';
import { loadEnvironment } from '../runner/environment.mjs';

if (process.argv[2] !== 'prod') throw new Error('Deploy requires ENVIRONMENT=prod');
const values = await loadEnvironment('prod');
if (!/^[a-f\d]{32}$/i.test(values.CLOUDFLARE_ACCOUNT_ID ?? '') || !values.CLOUDFLARE_API_TOKEN) {
  throw new Error('Fill CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in the production config');
}
const base = Object.fromEntries(['PATH', 'HOME', 'USERPROFILE', 'TMPDIR', 'SystemRoot', 'CI']
  .filter(key => process.env[key] !== undefined).map(key => [key, process.env[key]]));
base.CF_SEND_TELEMETRY = 'false';
base.WRANGLER_SEND_METRICS = 'false';
const run = (command, args, env = base) => {
  const result = spawnSync(command, args, { env, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
};
run(process.execPath, ['scripts/assets.mjs', 'prod']);
run('./node_modules/.bin/cf', ['build']);
run(process.execPath, ['scripts/audit.mjs', 'prod']);
run('./node_modules/.bin/cf', ['deploy', '--prebuilt'], {
  ...base, CLOUDFLARE_ACCOUNT_ID: values.CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN: values.CLOUDFLARE_API_TOKEN,
});
