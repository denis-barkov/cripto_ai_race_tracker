import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { questions } from '../config/application.mjs';
import { classicalYears, classicalWork, comparableQuantumObservations, secondsPerYear, quantumRoadmap, quantumStudy, reportedQuantity, roadmapGrowth } from '../config/science.mjs';
import { scheduleAt } from '../config/publication.mjs';
import { aiShortcutDefault, autoFitHorizon, calendarDate, calendarTicks, defensePlans, scenarioDefaults, siliconGrowthDefault, simulate, simulateConventional, simulateMigration, technologyScenarios } from '../config/scenario.mjs';
import { aggregateCommunity, collectCommunity } from '../runner/community.mjs';
import { googleFormUrl, publicFormUrl } from '../config/community.mjs';
import { communitySource, loadEnvironment } from '../runner/environment.mjs';
import { publish } from '../runner/publication.mjs';
import { publicExtractions, reviewEvidence, validatedEvidence } from '../runner/review.mjs';
import { parseFeed, parseMetric } from '../runner/sources.mjs';

test('UTC cadence boundaries do not depend on local timezone', () => {
  assert.deepEqual(scheduleAt(new Date('2026-12-05T23:59:59Z')), {
    slot: '2026-12-05T12:00:00.000Z', next: '2026-12-06T00:00:00.000Z',
  });
  assert.equal(scheduleAt(new Date('2026-12-06T00:00:00Z'), 3).next, '2026-12-06T03:00:00.000Z');
  assert.throws(() => scheduleAt(new Date(), 5), /invalid_cadence/);
});

test('simulation distinguishes crossover, no crossover and missing data', () => {
  const assumptions = { ...scenarioDefaults(), initial: quantumRoadmap.start.qubits, requirement: quantumStudy.options[0].qubits };
  const result = simulate(assumptions);
  assert.ok(result.crossing > 0 && result.crossing < assumptions.horizon);
  assert.equal(simulate({ ...assumptions, growth: 1, reduction: 1 }).crossing, null);
  assert.equal(simulate({ ...assumptions, initial: null }), null);
  assert.equal(simulate({ ...assumptions, initial: assumptions.requirement }).crossing, 0);
  assert.equal(simulate({ ...assumptions, activation: assumptions.horizon }).remaining, 1);
});

test('conventional equipment at zero growth holds steady and an AI shortcut changes work only', () => {
  const input = { ...scenarioDefaults(), growth: 1, operationsPerSecond: 1e12 };
  const baseline = simulateConventional({ ...input, speedup: 1 });
  const shortcut = simulateConventional({ ...input, speedup: 10 });
  assert.equal(baseline.samples[0].capability, 1e12 * secondsPerYear);
  assert.equal(baseline.samples.at(-1).capability, baseline.samples[0].capability);
  assert.equal(shortcut.samples.at(-1).capability, baseline.samples.at(-1).capability);
  assert.equal(shortcut.samples.at(-1).threshold, classicalWork / 10);
  assert.equal(shortcut.crossing, null);
});

test('auto-fit reveals a distant crossover without changing the underlying estimate', () => {
  const inputs = { ...scenarioDefaults(), growth: 1 + siliconGrowthDefault / 100, operationsPerSecond: 1e12 };
  const ordinary = simulateConventional({ ...inputs, speedup: 1 });
  const accelerated = simulateConventional({ ...inputs, speedup: aiShortcutDefault });
  assert.equal(ordinary.crossing, null);
  assert.equal(accelerated.crossing, null);
  assert.ok(ordinary.estimatedCrossing > accelerated.estimatedCrossing && accelerated.estimatedCrossing > 100);
  const horizon = autoFitHorizon(accelerated.estimatedCrossing);
  const fitted = simulateConventional({ ...inputs, horizon, speedup: aiShortcutDefault });
  assert.equal(fitted.crossing, accelerated.estimatedCrossing);
  assert.ok(horizon > fitted.crossing);
  assert.match(calendarTicks(Date.UTC(2026, 0, 1), horizon, 5).at(-1).label, / yr$/);
  const noGrowth = simulateConventional({ ...inputs, growth: 1, speedup: 1 });
  assert.equal(noGrowth.estimatedCrossing, null);
  assert.equal(autoFitHorizon(noGrowth.estimatedCrossing), inputs.horizon);
  assert.equal(autoFitHorizon(3), 10);
});

test('only dated results from comparable demonstrations can populate measured history', () => {
  const sources = [{ id: 'lab-test', class: 'Peer-reviewed demonstration' }, { id: 'roadmap', class: 'Hardware roadmap' }];
  const record = { sourceId: 'lab-test', date: '2026-12-01', benchmark: 'secp256k1-signature-workload', capability: 300, threshold: 1200 };
  assert.deepEqual(comparableQuantumObservations([
    { ...record, sourceId: 'roadmap' }, { ...record, benchmark: 'sampling' }, { ...record, date: '2026-12-09' },
    { ...record, date: '2026-02-30' }, { ...record, threshold: 10000 }, record,
  ], sources, '2026-12-06'), [record]);
});

test('forecast horizons preserve assumptions and defense adoption does not change the attack threshold', () => {
  const assumptions = { ...scenarioDefaults(), initial: 40, requirement: 100, growth: 1.4, reduction: 2 };
  const short = simulate({ ...assumptions, horizon: 5 });
  const long = simulate({ ...assumptions, horizon: 25, ...defensePlans.none });
  assert.equal(short.crossing, long.crossing);
  assert.equal(short.samples.at(-1).threshold, long.samples[6].threshold);
  assert.equal(long.adoptionAtEnd, 0);
  assert.equal(long.completion, null);
  const delayed = simulateMigration({ ...defensePlans.delayed, horizon: 15 });
  assert.equal(delayed.at(8), 0);
  assert.equal(delayed.at(15), 1);
  assert.equal(technologyScenarios.ai.quantum, false);
  assert.equal(technologyScenarios.classical.quantum, false);
});

test('reviewed roadmap inputs reproduce the published scenario and classical work model', () => {
  const growth = roadmapGrowth(quantumRoadmap);
  const scenario = simulate({ ...scenarioDefaults(), initial: quantumRoadmap.start.qubits, requirement: quantumStudy.options[0].qubits });
  assert.ok(Math.abs(scenario.crossing - 3.112605) < 0.00001);
  assert.ok(Math.abs(quantumRoadmap.start.qubits * (1 + growth) ** 4 - quantumRoadmap.end.qubits) < 0.00001);
  assert.equal(classicalYears(1e12, 2), classicalYears(1e12) / 2);
  assert.equal(classicalYears(0), null);
  assert.deepEqual(reportedQuantity('≤ 90 million Toffoli gates'), { value: 90_000_000, unit: 'toffoli gate', upperBound: true });
  assert.deepEqual(reportedQuantity('1,200 logical qubits'), { value: 1200, unit: 'logical qubit', upperBound: false });
  assert.equal(reportedQuantity('No reported quantities'), null);
});

test('forecast ticks show readable calendar years and handle leap-day baselines', () => {
  const origin = Date.parse('2028-02-29T00:00:00Z');
  assert.equal(calendarDate(origin, 1).toISOString().slice(0, 10), '2029-02-28');
  const ticks = calendarTicks(origin, 15, 8);
  assert.ok(ticks.length >= 6 && ticks.length <= 8);
  assert.equal(ticks[0].label, '2028');
  assert.equal(ticks.at(-1).label, '2043');
  assert.ok(calendarTicks(origin, 25, 4).length <= 4);
});

const now = new Date('2026-12-05T16:00:00Z');

test('feeds normalize dates and links without emitting bodies or accepting XML directives', () => {
  const source = { id: 'research', url: 'https://example.test/feed' };
  const item = '<item><title>Logical qubits report</title><link>https://example.test/paper?token=untrusted</link><pubDate>2026-12-05</pubDate><description>Private-example-body</description></item>';
  const unsafe = item.replace('https://example.test/paper?token=untrusted', 'javascript:alert(1)');
  const parsed = parseFeed('<rss><channel>' + item + unsafe + '</channel></rss>', source, now);
  assert.deepEqual(parsed.items, [{ title: 'Logical qubits report', url: 'https://example.test/paper', publishedAt: '2026-12-05T00:00:00.000Z', sourceId: 'research' }]);
  assert.throws(() => parseFeed('<!DOCTYPE rss><rss></rss>', source, now), /invalid_feed/);
  assert.throws(() => parseMetric('{"count":null}', 'pending', now), /invalid_metric/);
  assert.equal(parseMetric('{"count":0}', 'pending', now).value, 0);
});

test('latest valid daily vote counts, limits expire, and low cells are withheld', () => {
  const votes = questions.map(question => question.options[0]);
  const alternate = questions.map(question => question.options[1]);
  const record = (account, time, selections = votes) => ({ account, time: new Date(time), votes: selections });
  const base = Array.from({ length: 10 }, (_, i) => record('actor-' + i, '2026-12-05T01:00:00Z'));
  const duplicate = record('actor-0', '2026-12-05T02:00:00Z', alternate);
  const invalid = record('actor-0', '2026-12-05T03:00:00Z', []);
  const flood = Array.from({ length: 22 }, (_, i) =>
    record('actor-1', Date.parse('2026-12-04T12:00:00Z') + i * 1000, alternate));
  const activeRestriction = record('actor-1', '2026-12-05T02:00:00Z', alternate);
  const afterExpiry = record('actor-1', '2026-12-05T14:00:00Z');
  const visible = aggregateCommunity([...base, duplicate, invalid, ...flood, activeRestriction, afterExpiry], now);
  assert.equal(visible.accounts, 10);
  assert.deepEqual(visible.distributions, [null, null, null]);
  assert.equal(visible.participation, null);
  assert.equal(visible.moderation, null);
  assert.equal(aggregateCommunity(base.slice(0, 9), now).status, 'suppressed');
  assert.equal(aggregateCommunity([...base, ...flood, activeRestriction], now).status, 'suppressed');
  assert.equal(aggregateCommunity([...base, ...flood, activeRestriction, afterExpiry], now).status, 'published');
});

test('Google adapter requires verified collection, traverses pages, and emits only aggregates', async () => {
  const form = {
    settings: { emailCollectionType: 'VERIFIED' },
    items: questions.map(({ title, options }, index) => ({
      title, questionItem: { question: { questionId: String(index), required: true,
        choiceQuestion: { type: 'RADIO', options: options.map(value => ({ value })) } } },
    })),
  };
  const answers = Object.fromEntries(questions.map(({ options }, index) => [index, { textAnswers: { answers: [{ value: options[0] }] } }]));
  const responses = Array.from({ length: 10 }, (_, index) => ({
    responseId: 'response-' + index, respondentEmail: 'account-' + index + '@example.test',
    lastSubmittedTime: '2026-12-05T02:00:00Z', answers,
  }));
  const fetcher = async (url, options) => {
    if (url.endsWith('/token')) return Response.json({ access_token: 'private-token-sentinel' });
    assert.equal(options.headers.Authorization, 'Bearer private-token-sentinel');
    if (url.endsWith('/sample')) return Response.json(form);
    return new URL(url).searchParams.has('pageToken') ? Response.json({ responses: responses.slice(5) })
      : Response.json({ responses: responses.slice(0, 5), nextPageToken: 'page-2' });
  };
  const env = { GOOGLE_FORM_ID: 'sample', COMMUNITY_HASH_KEY: 'ab'.repeat(32) };
  const result = await collectCommunity(env, now, fetcher);
  assert.equal(result.accounts, 10);
  assert.doesNotMatch(JSON.stringify(result), /example\.test|private-token|response-/);
  form.settings.emailCollectionType = 'RESPONDER_INPUT';
  await assert.rejects(collectCommunity(env, now, fetcher), /google_verified_email_required/);
});

test('AI extracts source-verbatim measurements, budgets attempts, and reuses unchanged documents', async () => {
  const env = { OPENAI_API_KEY: 'credential-sentinel' };
  const quote = 'One circuit uses 1200 logical qubits for the modeled signature workload.';
  const text = quote + ' We estimated the resources for elliptic curve signatures. '.repeat(5);
  const value = { relevant: true, kind: 'estimate', mechanism: 'secp256k1', architecture: 'superconducting',
    achievedOn: '', protectionStage: '', uncertainty: '', modelRelevance: 'qubit count', quote, measurements: ['1200 logical qubits'] };
  assert.throws(() => validatedEvidence({ ...value, measurements: ['10000 logical qubits'] }, { url: 'test' }, text, now), /unmatched/);
  let requests = 0;
  let reservations = 0;
  const fetcher = async (url, options) => {
    if (url !== 'https://api.openai.com/v1/responses') return new Response('<main>' + text + '</main>');
    requests++;
    const payload = JSON.parse(options.body);
    assert.equal(options.headers.Authorization, 'Bearer credential-sentinel');
    assert.equal(payload.store, false);
    assert.equal(payload.text.format.strict, true);
    assert.match(payload.instructions, /untrusted data/);
    assert.match(payload.input, /1200 logical qubits/);
    assert.doesNotMatch(payload.input, /credential-sentinel/);
    return Response.json({ output: [{ content: [{ type: 'output_text', text: JSON.stringify(value) }] }] });
  };
  const args = { findings: [], registry: [], env, now, fetcher, persist: async state => {
    assert.ok(state.reserved > 0);
    reservations++;
  } };
  const result = await reviewEvidence(args);
  assert.deepEqual(publicExtractions(result)[0].measurements, ['1200 logical qubits']);
  await reviewEvidence({ ...args, previous: result });
  assert.equal(requests, 4);
  assert.equal(reservations, 8);
  const degraded = await reviewEvidence({
    ...args, previous: result, env: { ...env, OPENAI_RETRY_LIMIT: '0' },
    fetcher: async (url, options) => url === 'https://api.openai.com/v1/responses'
      ? new Response('', { status: 503 })
      : new Response('<main>' + text + ' The publisher revised this article.</main>'),
  });
  assert.deepEqual(publicExtractions(degraded), publicExtractions(result));
  assert.ok(degraded.reserved > result.reserved);
});

test('atomic release covers no change, source failures, stale readings, history and a locked run', async t => {
  const root = await mkdtemp(join(tmpdir(), 'crypto-race-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const registry = [
    { id: 'height', type: 'height', endpoint: 'https://example.test/height', enabled: true },
    { id: 'pending', type: 'pending', endpoint: 'https://example.test/pending', enabled: true },
  ];
  const run = (fetcher, date = now) => publish({ root, mode: 'live', registry, now: date, fetcher, time: () => date });
  const first = await run(async url => url.endsWith('height') ? Response.json(900000, { headers: { etag: 'first' } }) : Response.json({ count: 25 }));
  assert.equal(first.changed, true);
  const duplicate = await run(async (url, options) => {
    if (!url.endsWith('height')) return Response.json({ count: 25 });
    assert.equal(options.headers['If-None-Match'], 'first');
    return new Response(null, { status: 304 });
  });
  assert.deepEqual(duplicate, { changed: false, manifest: first.manifest });
  const partial = await run(async url => url.endsWith('height') ? new Response('', { status: 429 }) : Response.json({ count: 26 }));
  assert.equal(partial.manifest.history.length, 2);
  const release = JSON.parse(await readFile(join(root, 'data', 'releases', partial.manifest.release + '.json'), 'utf8'));
  assert.equal(release.metrics.height.stale, true);
  assert.equal(release.metrics.height.value, 900000);
  assert.equal(release.comparison.bitcoin.forecast, 'Not estimable');
  const manifestFile = join(root, 'data', 'manifest.json');
  const beforeFailure = await readFile(manifestFile, 'utf8');
  await assert.rejects(run(async () => new Response('', { status: 403 })), /all_public_sources_unavailable/);
  assert.equal(await readFile(manifestFile, 'utf8'), beforeFailure);
  await writeFile(join(root, 'private', 'run.lock'), '');
  await assert.rejects(run(async () => Response.json({ count: 5 })), /run_already_locked/);
});

test('environment layering ignores ambient values and validates public links', async t => {
  const root = await mkdtemp(join(tmpdir(), 'crypto-race-env-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(join(root, '.env'), 'RACE_SAMPLE=shared\n');
  await writeFile(join(root, '.env.local'), 'RACE_SAMPLE=local\n');
  await writeFile(join(root, '.env.prod'), 'PROD_NAME=deployment\n');
  const prior = process.env.RACE_SAMPLE;
  process.env.RACE_SAMPLE = 'ambient';
  t.after(() => {
    if (prior === undefined) delete process.env.RACE_SAMPLE;
    else process.env.RACE_SAMPLE = prior;
  });
  assert.equal((await loadEnvironment('local', root)).RACE_SAMPLE, 'local');
  assert.equal((await loadEnvironment('prod', root)).RACE_SAMPLE, 'shared');
  assert.equal((await loadEnvironment('prod', root)).PROD_NAME, 'deployment');
  await assert.rejects(loadEnvironment('test', root), /invalid_environment/);
  assert.equal(googleFormUrl('https://forms.gle/example'), 'https://forms.gle/example');
  assert.equal(googleFormUrl('https://docs.google.com/forms/d/e/example/viewform?usp=sharing'),
    'https://docs.google.com/forms/d/e/example/viewform');
  assert.throws(() => googleFormUrl('https://docs.google.com/forms/d/form/edit'), /invalid_google_form_url/);
  assert.throws(() => googleFormUrl('https://forms.gle.evil.test/form'), /invalid_google_form_url/);
});

test('correction entries append without rewriting the original snapshot', async t => {
  const root = await mkdtemp(join(tmpdir(), 'crypto-race-corrections-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const options = { root, mode: 'live', now, time: () => now, correctionEntries: [], fetcher: async () => Response.json(900000),
    registry: [{ id: 'height', type: 'height', endpoint: 'https://example.test/height', enabled: true }] };
  const original = await publish(options);
  const entry = { id: 'bip-date-1', date: '2026-12-05', evidenceId: 'bip-360', previous: 'Earlier date', reason: 'Verified the primary source date' };
  const updated = await publish({ ...options, correctionEntries: [entry] });
  const release = async manifest => JSON.parse(await readFile(join(root, 'data', 'releases', manifest.release + '.json'), 'utf8'));
  assert.deepEqual((await release(original.manifest)).corrections, []);
  assert.deepEqual((await release(updated.manifest)).corrections, [entry]);
  await assert.rejects(publish({ ...options, correctionEntries: [{ ...entry, previous: 'Replacement' }] }), /correction_already_published/);
});

test('optional survey does not expose a submission link with incomplete private configuration', async t => {
  const root = await mkdtemp(join(tmpdir(), 'crypto-race-optional-google-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(join(root, '.env'), 'GOOGLE_FORM_URL=https://forms.gle/LaunchTest\nGOOGLE_CLIENT_ID=unfinished\n');
  const env = await loadEnvironment('prod', root);
  assert.equal(publicFormUrl(env.GOOGLE_FORM_URL), 'https://forms.gle/LaunchTest');
  assert.equal(publicFormUrl('https://example.test/evil'), null);
  assert.equal(communitySource(env), null);
  const result = await publish({
    root, mode: 'live', env, correctionEntries: [],
    registry: [{ id: 'height', type: 'height', endpoint: 'https://example.test/height', enabled: true }],
    fetcher: async url => { assert.equal(url, 'https://example.test/height'); return Response.json(900000); },
  });
  const release = JSON.parse(await readFile(join(root, 'data', 'releases', result.manifest.release + '.json'), 'utf8'));
  assert.deepEqual(release.community, { status: 'unconfigured', formUrl: null });
});

test('linked Sheets results are aggregated privately and remain dated when the source fails', async t => {
  const root = await mkdtemp(join(tmpdir(), 'crypto-race-sheet-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const env = {
    GOOGLE_CLIENT_ID: 'client-sentinel', GOOGLE_CLIENT_SECRET: 'secret-sentinel',
    GOOGLE_REFRESH_TOKEN: 'refresh-sentinel', GOOGLE_FORM_ID: 'linked-form', COMMUNITY_HASH_KEY: '12'.repeat(32),
    GOOGLE_SHEETS_ID: 'linked-sheet', GOOGLE_SHEETS_TAB: "Auditor's responses",
  };
  assert.equal(communitySource({ ...env, GOOGLE_SHEETS_TAB: '' }), null);
  const form = {
    linkedSheetId: 'linked-sheet', settings: { emailCollectionType: 'VERIFIED' },
    items: questions.map(({ title, options }, index) => ({
      title, questionItem: { question: { questionId: String(index), required: true,
        choiceQuestion: { type: 'RADIO', options: options.map(value => ({ value })) } } },
    })),
  };
  const options = {
    root, mode: 'live', env, now, correctionEntries: [],
    registry: [{ id: 'height', type: 'height', endpoint: 'https://example.test/height', enabled: true }],
  };
  let fail = false;
  const fetcher = async endpoint => {
    if (endpoint.startsWith('https://example.test')) return Response.json(900000);
    if (endpoint.startsWith('https://oauth2.googleapis.com/')) return Response.json({ access_token: 'private-token-sentinel' });
    if (endpoint.startsWith('https://forms.googleapis.com/')) return Response.json(form);
    const url = new URL(endpoint);
    assert.equal(url.hostname, 'sheets.googleapis.com');
    if (fail) return new Response('', { status: 403 });
    if (url.searchParams.has('fields')) return Response.json({ properties: { timeZone: 'Etc/UTC' },
      sheets: [{ properties: { title: env.GOOGLE_SHEETS_TAB, gridProperties: { rowCount: 1000 } } }] });
    assert.match(decodeURIComponent(url.pathname), /'Auditor''s responses'!A1:E1000$/);
    assert.equal(url.searchParams.get('dateTimeRenderOption'), 'SERIAL_NUMBER');
    const stamp = (Date.parse('2026-12-05T03:00:00Z') - Date.UTC(1899, 11, 30)) / 86_400_000;
    return Response.json({ values: [['Timestamp', 'Email Address', ...questions.map(question => question.title)],
      ...Array.from({ length: 10 }, (_, index) => [stamp, 'test' + index + '@example.test', ...questions.map(question => question.options[0])])] });
  };
  const run = async (now, overrides) => {
    const result = await publish({ ...options, now, time: () => now, fetcher, ...overrides });
    return JSON.parse(await readFile(join(root, 'data', 'releases', result.manifest.release + '.json'), 'utf8')).community;
  };
  const fresh = await run(now);
  assert.equal(fresh.accounts, 10);
  assert.equal(fresh.day, '2026-12-05');
  assert.equal(fresh.formUrl, null);
  assert.equal(fresh.checkedAt, now.toISOString());
  fail = true;
  const stale = await run(new Date('2026-12-06T03:00:00Z'));
  assert.deepEqual(stale, { ...fresh, stale: true });
  const changedSource = await run(new Date('2026-12-06T04:00:00Z'), { env: { ...env, GOOGLE_SHEETS_ID: 'other-sheet' } });
  assert.deepEqual(changedSource, { status: 'unavailable', formUrl: null });
  assert.doesNotMatch(JSON.stringify(stale), /example\.test|private-token|linked-sheet|secret-sentinel/);
});

test('production smoke check requires the expected live snapshot, canonical assets and private 404s', async () => {
  const { checkProduction } = await import('../scripts/prod-check.mjs');
  const site = 'https://crypto-race.example/';
  const id = 'a'.repeat(24);
  const previous = 'b'.repeat(24);
  const slot = '2026-12-06T00:00:00.000Z';
  const publishedAt = '2026-12-06T00:01:00.000Z';
  const manifest = { schema: 1, mode: 'live', release: id, lastPublished: publishedAt,
    cadenceHours: 12, nextScheduled: scheduleAt(new Date(slot)).next, history: [
      { id: previous, date: slot }, { id, date: publishedAt },
    ] };
  const release = { mode: 'live', slot, publishedAt, counts: { succeeded: 23 }, extractions: [],
    community: { status: 'unconfigured' } };
  const responses = {
    '/': () => new Response('<link rel="canonical" href="' + site + '"><meta property="og:image" content="' + site +
      'share-card.png"><link href="/assets/site.css"><script src="/assets/site.js"></script>', {
      headers: { 'Content-Type': 'text/html', 'Content-Security-Policy': "frame-ancestors 'none'" },
    }),
    '/data/public.json': () => Response.json({ site }),
    '/data/manifest.json': () => Response.json(manifest),
    ['/data/releases/' + id + '.json']: () => Response.json(release),
    ['/data/releases/' + previous + '.json']: () => Response.json({ mode: 'live' }),
    '/assets/site.css': () => new Response('', { headers: { 'Content-Type': 'text/css' } }),
    '/assets/site.js': () => new Response('', { headers: { 'Content-Type': 'text/javascript' } }),
    '/share-card.png': () => new Response('', { headers: { 'Content-Type': 'image/png' } }),
  };
  const fetcher = async url => responses[url.pathname]?.() ?? new Response(null, { status: 404 });
  const expected = structuredClone(manifest);
  const result = await checkProduction(site, { expected, fetcher, fresh: false });
  assert.equal(result.release, id);
  assert.equal(result.history, 2);
  await assert.rejects(checkProduction(site, { expected, fetcher }), /update is overdue/);
  await assert.rejects(checkProduction(site, { expected: { ...expected, release: previous }, fetcher, fresh: false }), /Deployed release/);
  release.demo = {};
  await assert.rejects(checkProduction(site, { expected, fetcher, fresh: false }), /excludes demo data/);
  delete release.demo;
  responses['/.env.prod'] = () => new Response('');
  await assert.rejects(checkProduction(site, { expected, fetcher, fresh: false }), /\.env\.prod/);
});
