import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { loadEnvironment } from '../runner/environment.mjs';

const action = process.argv[3] ?? 'deploy';
if (process.argv[2] !== 'prod' || !['deploy', 'provision'].includes(action)) {
  throw new Error('Pages requires ENVIRONMENT=prod and a valid action');
}
const values = await loadEnvironment('prod');
const project = values.CLOUDFLARE_PAGES_PROJECT;
const branch = values.CLOUDFLARE_PAGES_BRANCH || 'main';
if (!/^[a-f\d]{32}$/i.test(values.CLOUDFLARE_ACCOUNT_ID ?? '') || !values.CLOUDFLARE_API_TOKEN ||
    !/^[a-z\d]+(?:-[a-z\d]+)*$/.test(project ?? '') || !/^[\w.-]+$/.test(branch)) {
  throw new Error('Fill the Pages project, account ID, token and production branch in .env.prod');
}
const headers = { Authorization: 'Bearer ' + values.CLOUDFLARE_API_TOKEN, 'Content-Type': 'application/json' };
const endpoint = 'https://api.cloudflare.com/client/v4/accounts/' + values.CLOUDFLARE_ACCOUNT_ID + '/pages/projects';
const api = (url, options) => fetch(url, { ...options, headers, redirect: 'error', signal: AbortSignal.timeout(12_000) });
let target = await api(endpoint + '/' + project);
if (target.status === 404 && action === 'provision') {
  target = await api(endpoint, { method: 'POST', body: JSON.stringify({ name: project, production_branch: branch }) });
}
if (!target.ok) throw new Error('Cloudflare Pages project check failed with HTTP ' + target.status);
const { result: pages } = await target.json();
if (pages?.name !== project || pages.production_branch !== branch || pages.source) {
  throw new Error('Pages target must be the expected Direct Upload project and production branch');
}
if (action === 'provision') {
  console.log('Pages project ready at ' + pages.subdomain);
  process.exit(0);
}

const base = Object.fromEntries(['PATH', 'HOME', 'USERPROFILE', 'TMPDIR', 'SystemRoot', 'CI']
  .filter(key => process.env[key] !== undefined).map(key => [key, process.env[key]]));
base.CF_SEND_TELEMETRY = 'false';
base.WRANGLER_SEND_METRICS = 'false';
const run = (command, args, env = base, cwd) => {
  const result = spawnSync(command, args, { env, cwd, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
};
run('make', ['build', 'ENVIRONMENT=prod']);
// Pages Direct Upload takes the same audited files as the local runtime. Run outside the environment-file directory.
const assets = resolve('.cloudflare/output/v1/workers/default/assets');
run('npm', ['exec', '--yes', '--package=wrangler@4.171.0', '--', 'wrangler', 'pages', 'deploy', '.',
  '--project-name', project, '--branch', branch], {
  ...base, CLOUDFLARE_ACCOUNT_ID: values.CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN: values.CLOUDFLARE_API_TOKEN,
  WRANGLER_LOAD_DEV_VARS_FROM_DOT_ENV: 'false',
}, assets);
