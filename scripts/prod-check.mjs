import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { manifestIsValid, releasePath, scheduleAt } from '../config/publication.mjs';
import { loadEnvironment, publicConfiguration } from '../runner/environment.mjs';

export async function checkProduction(site, { expected, fresh = true, fetcher = fetch } = {}) {
  assert.equal(new URL(site).protocol, 'https:', 'Production checks require HTTPS');
  const request = path => fetcher(new URL(path, site), {
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12_000),
  });
  const read = async (path, type) => {
    const response = await request(path);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('content-type') ?? '', type, path);
    return response;
  };
  const [home, manifestResponse, configResponse] = await Promise.all([
    read('/', /text\/html/), read('/data/manifest.json', /application\/json/), read('/data/public.json', /application\/json/),
  ]);
  assert.match(home.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/);
  const [html, manifest, config] = await Promise.all([home.text(), manifestResponse.json(), configResponse.json()]);
  assert.equal(config.site, site, 'Canonical site configuration');
  assert.ok(html.includes('<link rel="canonical" href="' + site + '">'), 'Canonical page URL');
  assert.ok(html.includes('content="' + new URL('share-card.png', site).href + '"'), 'Social image URL');
  assert.ok(manifestIsValid(manifest) && manifest.mode === 'live' && manifest.release, 'Production live manifest');
  if (expected) {
    assert.equal(manifest.release, expected.release, 'Deployed release');
    assert.deepEqual(manifest.history, expected.history, 'Snapshot history');
  }
  const releaseResponse = await read(releasePath(manifest.release), /application\/json/);
  const release = await releaseResponse.json();
  assert.equal(release.mode, 'live', 'Production live release');
  assert.ok(!Object.hasOwn(release, 'demo'), 'Production release excludes demo data');
  assert.equal(release.publishedAt, manifest.lastPublished, 'Published timestamp');
  const timing = scheduleAt(new Date(release.slot), manifest.cadenceHours);
  assert.equal(timing.next, manifest.nextScheduled, 'Next scheduled publication');
  if (fresh) assert.ok(Date.parse(manifest.nextScheduled) > Date.now(), 'Production data update is overdue');
  const previous = manifest.history.filter(item => item.id !== manifest.release).at(-1);
  const css = html.match(/href="(\/assets\/[\w.-]+\.css)"/)?.[1];
  const js = html.match(/src="(\/assets\/[\w.-]+\.js)"/)?.[1];
  assert.ok(css && js, 'Built CSS and JavaScript references');
  await Promise.all([
    read(css, /text\/css/), read(js, /javascript/), read('/share-card.png', /image\/png/),
    previous && read(releasePath(previous.id), /application\/json/),
    ...['/.env', '/.env.prod', '/runner/cli.mjs', '/private/state.json'].map(async path => {
      assert.equal((await request(path)).status, 404, path);
    }),
  ]);
  return { site, release: manifest.release, history: manifest.history.length, lastPublished: manifest.lastPublished,
    nextScheduled: manifest.nextScheduled, sourceSuccesses: release.counts.succeeded, extractions: release.extractions.length,
    community: release.community.status };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] !== 'prod') throw new Error('Production checks require ENVIRONMENT=prod');
  const { site } = publicConfiguration(await loadEnvironment('prod'));
  console.log(JSON.stringify(await checkProduction(site)));
  if (process.argv[3] === 'browser') {
    const result = spawnSync('make', ['test-browser'], { stdio: 'inherit', env: { ...process.env,
      RACE_BROWSER_URL: site.replace(/\/$/, ''), RACE_EXPECT_MODE: 'live', RACE_SCREENSHOTS: '0',
    } });
    process.exitCode = result.status ?? 1;
  }
}
