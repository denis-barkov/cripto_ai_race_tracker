import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { loadEnvironment, googlePrivateKeys } from '../runner/environment.mjs';
import { manifestIsValid } from '../config/publication.mjs';

const environment = process.argv[2] ?? 'local';
const workerRoot = '.cloudflare/output/v1/workers/default';
const root = join(workerRoot, 'assets');
const values = await loadEnvironment(environment);
const privateKeys = [...googlePrivateKeys, 'OPENAI_API_KEY', 'OPENAI_MODEL', 'CLOUDFLARE_API_TOKEN'];
const secrets = privateKeys.filter(key => values[key]?.length >= 8).map(key => values[key]);
const publicPaths = /^(?:index\.html|404\.html|robots\.txt|race-icon\.svg|share-card\.png|methodology\.md|fonts\/OFL-Inter\.txt|_headers|data\/(?:manifest|public)\.json|data\/releases\/[a-f\d]{24}\.json|assets\/[\w.-]+\.(?:js|css)|assets\/inter-latin-wght-normal-[\w-]+\.woff2)$/;
const files = (await readdir(root, { recursive: true, withFileTypes: true })).filter(entry => !entry.isDirectory());
for (const entry of files) {
  const file = join(entry.parentPath, entry.name);
  if (!entry.isFile() || !publicPaths.test(file.slice(root.length + 1))) throw new Error('Unexpected public artifact ' + file);
  if ((await stat(file)).size > 25 * 1024 * 1024) throw new Error('Pages asset exceeds Free plan file size limit');
  const text = await readFile(file, 'utf8');
  if (secrets.some(secret => text.includes(secret)) ||
      /"respondentEmail"\s*:|"responseId"\s*:|"access_token"\s*:|-----BEGIN PRIVATE KEY-----/.test(text)) {
    throw new Error('Private data detected in public artifact ' + file);
  }
}
if (files.length > 20_000) throw new Error('Pages asset count exceeds Free plan limit');
const manifest = JSON.parse(await readFile(join(root, 'data/manifest.json'), 'utf8'));
if (!manifestIsValid(manifest) || environment === 'prod' && manifest.mode !== 'live') throw new Error('Invalid built manifest');
const worker = JSON.parse(await readFile(join(workerRoot, 'worker.config.json'), 'utf8'));
const workerFiles = await readdir(workerRoot);
if (workerFiles.sort().join(',') !== 'assets,worker.config.json' ||
    Object.keys(worker).some(key => !['name', 'compatibilityDate', 'assets'].includes(key))) {
  throw new Error('Public Worker must contain static assets only');
}
console.log('Static bundle boundary verified across ' + files.length + ' files.');
