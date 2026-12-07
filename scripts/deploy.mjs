import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { loadEnvironment, publicConfiguration } from '../runner/environment.mjs';
import { atomicWrite, releaseRoot, withCycleLock } from '../runner/publication.mjs';
import { checkProduction } from './prod-check.mjs';

const wrangler = ['exec', '--yes', '--package=wrangler@4.171.0', '--', 'wrangler'];
const base = Object.fromEntries(['PATH', 'HOME', 'USERPROFILE', 'TMPDIR', 'SystemRoot', 'CI']
  .filter(key => process.env[key] !== undefined).map(key => [key, process.env[key]]));
base.CF_SEND_TELEMETRY = 'false';
base.WRANGLER_SEND_METRICS = 'false';
base.WRANGLER_LOAD_DEV_VARS_FROM_DOT_ENV = 'false';

function pagesSettings(values) {
  const account = values.CLOUDFLARE_ACCOUNT_ID;
  const token = values.CLOUDFLARE_API_TOKEN?.trim();
  if (!token) throw new Error('Set CLOUDFLARE_API_TOKEN in .env.prod with Pages and Tag Read/Write permissions');
  const project = values.CLOUDFLARE_PAGES_PROJECT;
  const branch = values.CLOUDFLARE_PAGES_BRANCH || 'main';
  if (!/^[a-f\d]{32}$/i.test(account ?? '') ||
      !/^[a-z\d]+(?:-[a-z\d]+)*$/.test(project ?? '') || !/^[\w.-]+$/.test(branch)) {
    throw new Error('Fill the Pages project, account ID, token and production branch in .env.prod');
  }
  const tags = { project: values.TAG_PROJECT, environment: values.TAG_ENVIRONMENT,
    'managed-by': values.TAG_MANAGED_BY, purpose: values.TAG_PURPOSE };
  if (!Object.values(tags).every(value => /^[a-z\d][a-z\d_-]{0,127}$/.test(value ?? '')) ||
      tags.environment !== 'production' || tags['managed-by'] !== 'script') {
    throw new Error('Set valid TAG_PROJECT, TAG_ENVIRONMENT=production, TAG_MANAGED_BY=script and TAG_PURPOSE');
  }
  return { account, token, project, branch, tags };
}

function accountApi(account, token) {
  const base = 'https://api.cloudflare.com/client/v4/accounts/' + account;
  return async (path, operation, options = {}) => {
    const response = await fetch(base + path, { ...options, redirect: 'error', signal: AbortSignal.timeout(12_000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...options.headers } });
    const body = await response.json().catch(() => null);
    if (response.status === 404 && operation === 'project lookup') return null;
    if (!response.ok || body?.success !== true) {
      const codes = body?.errors?.map(error => error.code).filter(Number.isInteger).join(', ');
      throw new Error('Cloudflare ' + operation + ' failed (HTTP ' + response.status + (codes ? ', codes ' + codes : '') + ')');
    }
    return body.result;
  };
}

async function reconcileTags(api, pages, expected, provision) {
  const resource = { resource_type: 'pages_project', resource_id: pages.name };
  const path = '/tags?' + new URLSearchParams(resource);
  let current = await api(path, 'Pages tag read');
  if (current?.id !== resource.resource_id || current.type !== resource.resource_type || !current.etag || !current.tags) {
    throw new Error('Cloudflare returned unexpected Pages tagging metadata');
  }
  const owns = current.tags.project === expected.project;
  if (current.tags.project && !owns || !owns && pages.canonical_deployment?.id) {
    throw new Error('Existing Pages project ownership could not be verified');
  }
  const matches = () => Object.entries(expected).every(([key, value]) => current.tags[key] === value);
  if (provision && !matches()) {
    await api('/tags', 'Pages tag update', { method: 'PUT', headers: { 'If-Match': current.etag },
      body: JSON.stringify({ ...resource, tags: { ...current.tags, ...expected } }) });
    current = await api(path, 'Pages tag verification');
  }
  if (!matches()) throw new Error('Pages tags do not match configuration. Run make pages-project ENVIRONMENT=prod');
}

export async function deployPages(values, provision = false) {
  const { account, token, project, branch, tags } = pagesSettings(values);
  const api = accountApi(account, token);
  const projects = '/pages/projects';
  const path = projects + '/' + project;
  let pages = await api(path, 'project lookup');
  if (!pages && provision) pages = await api(projects, 'project creation', {
    method: 'POST', body: JSON.stringify({ name: project, production_branch: branch }),
  });
  if (pages?.name !== project || !pages.id || pages.production_branch !== branch || pages.source ||
      !/^[a-z\d-]+\.pages\.dev$/.test(pages.subdomain ?? '')) {
    throw new Error('Pages target must be the expected Direct Upload project and production branch');
  }
  await reconcileTags(api, pages, tags, provision);
  if (provision) {
    console.log(JSON.stringify({ account, project, id: pages.id, site: 'https://' + pages.subdomain, tags }));
    return;
  }
  const { site } = publicConfiguration(values);
  if (!site || new URL(site).hostname !== pages.subdomain && !pages.domains?.includes(new URL(site).hostname)) {
    throw new Error('Set PUBLIC_SITE_URL to the assigned Pages HTTPS origin');
  }

  const run = (command, args, env = base, cwd) => {
    const result = spawnSync(command, args, { env, cwd, stdio: 'inherit' });
    if (result.status !== 0) throw new Error(command + ' failed with exit code ' + (result.status ?? 'unknown'));
  };
  run('make', ['build', 'ENVIRONMENT=prod']);
  const assets = resolve('.cloudflare/output/v1/workers/default/assets');
  const expected = JSON.parse(await readFile(join(assets, 'data/manifest.json'), 'utf8'));
  // Upload only the audited public directory, outside the environment-file directory.
  run('npm', [...wrangler, 'pages', 'deploy', '.',
    '--project-name', project, '--branch', branch], {
    ...base, CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token,
  }, assets);
  let result;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      result = await checkProduction(site, { expected, fresh: false });
      break;
    } catch (error) {
      if (attempt === 4) throw error;
      await delay(4000);
    }
  }
  const published = await api(path, 'deployment verification');
  const deployment = published?.canonical_deployment;
  if (!deployment?.id || deployment.environment !== 'production') throw new Error('Pages production deployment is unverified');
  await atomicWrite(join(releaseRoot('prod', 'live'), 'private', 'last-deployed'), expected.release);
  console.log(JSON.stringify({ event: 'production_verified', account, project, deployment: deployment.id, ...result }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const action = process.argv[3] ?? 'deploy';
  if (process.argv[2] !== 'prod' || !['deploy', 'provision'].includes(action)) {
    throw new Error('Pages requires ENVIRONMENT=prod and a valid action');
  }
  await withCycleLock(async () => deployPages(await loadEnvironment('prod'), action === 'provision'));
}
