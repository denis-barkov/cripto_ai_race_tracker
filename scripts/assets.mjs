import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadEnvironment, publicConfiguration } from '../runner/environment.mjs';
import { manifestIsValid } from '../config/publication.mjs';
import { initialManifest, readJson, releaseRoot } from '../runner/publication.mjs';

const environment = process.argv[2] ?? 'local';
if (!['local', 'prod'].includes(environment)) throw new Error('invalid_environment');
const environmentValues = await loadEnvironment(environment);
const publicConfig = publicConfiguration(environmentValues);
if (environment !== 'prod') delete publicConfig.gtmId;
const selected = environment === 'prod' ? 'live' : await readFile('.race/local/selection', 'utf8').catch(error => {
  if (error.code === 'ENOENT') return 'live';
  throw error;
});
if (!['live', 'fixture'].includes(selected)) throw new Error('invalid_selection');
const input = join(releaseRoot(environment, selected), 'data');
const manifest = await readJson(join(input, 'manifest.json'), initialManifest(new Date(), environmentValues.UPDATE_CADENCE_HOURS));
if (!manifestIsValid(manifest) || manifest.release && manifest.mode !== selected ||
    environment === 'prod' && (manifest.mode !== 'live' || !manifest.release)) throw new Error('invalid_build_input');
const directory = '.race/assets';
await rm(directory, { recursive: true, force: true });
await cp('site/static', directory, { recursive: true });
if (publicConfig.gtmId) {
  const file = join(directory, '_headers');
  const headers = await readFile(file, 'utf8');
  const tagManager = ' https://www.googletagmanager.com';
  const measurement = tagManager + ' https://*.google-analytics.com';
  await writeFile(file, headers
    .replace("script-src 'self';", "script-src 'self'" + tagManager + ';')
    .replace("img-src 'self' data: blob:;", "img-src 'self' data: blob:" + measurement + ';')
    .replace("connect-src 'self';", "connect-src 'self'" + measurement + ' https://*.google.com;'));
}
const data = join(directory, 'data');
await mkdir(join(data, 'releases'), { recursive: true });
const ids = new Set(manifest.history.map(item => item.id));
if (manifest.release && !ids.has(manifest.release)) throw new Error('unlisted_current_release');
for (const id of ids) {
  const name = id + '.json';
  const source = join(input, 'releases', name);
  const current = await readJson(source, null);
  if (current?.mode !== selected || current.schema !== 1 || selected === 'live' && 'demo' in current) throw new Error('invalid_release');
  await cp(source, join(data, 'releases', name));
}
await writeFile(join(data, 'manifest.json'), JSON.stringify(manifest));

await cp('doc/methodology.md', join(directory, 'methodology.md'));
await writeFile(join(data, 'public.json'), JSON.stringify(publicConfig));
