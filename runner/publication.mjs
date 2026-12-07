import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { settings, lenses } from '../config/application.mjs';
import { evidence, defenses, corrections } from '../config/evidence.mjs';
import { scheduleAt, manifestIsValid } from '../config/publication.mjs';
import { publicFormUrl } from '../config/community.mjs';
import { sources } from '../config/sources.mjs';
import { collectSources, publicSources } from './sources.mjs';
import { collectCommunity } from './community.mjs';
import { extractedDevelopments, publicExtractions, reviewEvidence } from './review.mjs';
import { safeFailure } from './http.mjs';
import { demoSnapshot } from './demo.mjs';
import { editorialDevelopments, scienceFor } from '../config/science.mjs';
import { communitySource } from './environment.mjs';

export const releaseRoot = (environment, mode) => join('.race', environment, mode);
export const initialManifest = (now, cadence = settings.cadenceHours) => ({ schema: 1, mode: 'unpublished', release: null, history: [],
  lastPublished: null, cadenceHours: cadence, nextScheduled: scheduleAt(now, cadence).next });

export async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
}

export async function atomicWrite(file, contents) {
  const temporary = file + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(temporary, contents, { mode: 0o600 });
    await rename(temporary, file);
  } finally {
    await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error; });
  }
}

export async function withCycleLock(work) {
  // The Cloudflare build output is shared within a checkout.
  await mkdir('.race', { recursive: true });
  const lock = '.race/cycle.lock';
  const handle = await open(lock, 'wx', 0o600).catch(error => {
    if (error.code === 'EEXIST') throw new Error('another_cycle_is_running');
    throw error;
  });
  try {
    return await work();
  } finally {
    await handle.close();
    await unlink(lock);
  }
}

export async function publish({ root, mode, env = {}, now = new Date(), fetcher = fetch, registry = sources,
  correctionEntries = corrections, time = () => new Date() }) {
  if (!['live', 'fixture'].includes(mode)) throw new Error('invalid_mode');
  const directory = join(root, 'data');
  const privateDirectory = join(root, 'private');
  const manifestFile = join(directory, 'manifest.json');
  const releases = join(directory, 'releases');
  await mkdir(releases, { recursive: true });
  await mkdir(privateDirectory, { recursive: true, mode: 0o700 });
  const lock = join(privateDirectory, 'run.lock');
  let acquired;
  try {
    acquired = await open(lock, 'wx', 0o600);
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error('run_already_locked');
    throw error;
  }
  try {
    const cadence = env.UPDATE_CADENCE_HOURS ?? settings.cadenceHours;
    const manifest = await readJson(manifestFile, initialManifest(now, cadence));
    if (!manifestIsValid(manifest)) throw new Error('invalid_previous_manifest');
    const schedule = scheduleAt(now, cadence);
    const previousState = await readJson(join(privateDirectory, 'state.json'), {});
    const results = await collectSources(previousState.sources ?? {}, { now, fetcher }, registry);
    const health = publicSources(registry, results);
    const succeeded = health.filter(source => ['ok', 'unchanged'].includes(source.status)).length;
    if (!succeeded) throw new Error('all_public_sources_unavailable');
    const known = new Map();
    for (const result of Object.values(results)) {
      for (const finding of result.items ?? []) known.set(finding.url, finding);
    }
    const findings = [...known.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 30);
    const previousRelease = manifest.release ? await readJson(join(releases, manifest.release + '.json'), null) : null;
    const surveySource = mode === 'live' ? communitySource(env) : null;
    const formUrl = surveySource ? publicFormUrl(env.GOOGLE_FORM_URL) : null;
    let community = { status: formUrl ? 'awaiting_results' : 'unconfigured', formUrl };
    let surveyCache;
    if (surveySource) {
      const sourceKey = createHash('sha256').update(JSON.stringify({ ...surveySource, formUrl })).digest('hex');
      if (previousState.survey?.sourceKey === sourceKey) surveyCache = previousState.survey;
      const priorSurvey = previousRelease?.community;
      if (!previousState.survey && !surveySource.sheetId && formUrl && priorSurvey?.formUrl === formUrl && priorSurvey.status === 'published') {
        const { formUrl: priorUrl, checkedAt, stale, ...results } = priorSurvey;
        surveyCache = { sourceKey, results, checkedAt: checkedAt ?? previousRelease.publishedAt };
      }
      try {
        const results = await collectCommunity(env, now, fetcher, surveySource);
        surveyCache = { sourceKey, results, checkedAt: now.toISOString() };
        community = { ...results, formUrl, checkedAt: surveyCache.checkedAt };
      } catch (error) {
        const reason = /^google_[a-z_]+$|^missing_google_token$/.test(error.message) ? error.message : safeFailure(error);
        console.warn(JSON.stringify({ event: 'community_collection_failed', severity: 'warn', reason }));
        community = surveyCache ? { ...surveyCache.results, checkedAt: surveyCache.checkedAt, stale: true, formUrl }
          : { status: 'unavailable', formUrl };
      }
    }
    const statePath = join(privateDirectory, 'state.json');
    let review = previousState.extraction;
    if (mode === 'live' && env.OPENAI_API_KEY) {
      review = await reviewEvidence({ findings, registry, env, previous: review, now, fetcher,
        persist: extraction => atomicWrite(statePath, JSON.stringify({ sources: results, survey: surveyCache, extraction })) });
    }
    const comparison = Object.fromEntries(Object.keys(lenses).map(network => [network, {
      status: 'Insufficient evidence', measured: null, threshold: null, forecast: 'Not estimable',
    }]));
    const correctionLog = new Map(previousRelease?.corrections.map(item => [item.id, item]) ?? []);
    for (const { id, date, evidenceId, previous, reason } of correctionEntries) {
      if (!/^[a-z0-9-]+$/.test(id) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
          !evidence.some(item => item.id === evidenceId) || typeof previous !== 'string' || !previous.trim() ||
          typeof reason !== 'string' || !reason.trim()) throw new Error('invalid_correction');
      const entry = { id, date, evidenceId, previous, reason };
      if (correctionLog.has(id) && JSON.stringify(correctionLog.get(id)) !== JSON.stringify(entry)) throw new Error('correction_already_published');
      correctionLog.set(id, entry);
    }
    const extractions = publicExtractions(review);
    const developments = [...new Map([...extractedDevelopments(review), ...editorialDevelopments]
      .map(item => [item.url, item])).values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
    const current = {
      schema: 1, mode, methodology: settings.methodology, slot: schedule.slot, comparison,
      science: Object.fromEntries(Object.keys(lenses).map(network => [network, scienceFor(network, extractions, now.toISOString().slice(0, 10))])),
      developments,
      extractions,
      evidence, defenses, sources: health, findings, community, corrections: [...correctionLog.values()],
      metrics: Object.fromEntries(registry.filter(source => source.type !== 'feed').map(source => {
        const result = results[source.id];
        if (!result?.metric) return [source.id, null];
        return [source.id, { ...result.metric, sourceId: source.id,
          stale: !['ok', 'unchanged'].includes(result.status) || now - new Date(result.metric.observedAt) > cadence * 7_200_000 }];
      })),
      counts: { monitored: health.filter(source => source.enabled).length, succeeded,
        newFindings: findings.filter(finding => !previousRelease?.findings.some(prior => prior.url === finding.url)).length },
    };
    if (mode === 'fixture') {
      const { community: sampleCommunity, ...demo } = demoSnapshot(schedule.slot);
      current.demo = demo;
      current.community = sampleCommunity;
    }
    // Same slot and same readings preserve the existing release. Request timestamps are health metadata.
    const semantic = ({ publishedAt, ...value }) => JSON.stringify({ ...value,
      community: { ...value.community, checkedAt: null }, counts: { ...value.counts, newFindings: 0 },
      sources: value.sources.map(({ checkedAt, lastSuccess, status, lastPublication, ...source }) => ({ ...source,
        status: status === 'unchanged' ? 'ok' : status,
        lastPublication: ['height', 'pending'].includes(source.type) ? null : lastPublication,
      })),
      metrics: Object.fromEntries(Object.entries(value.metrics).map(([id, metric]) =>
        [id, metric && id !== 'price' ? { ...metric, observedAt: null } : metric])),
    });
    await atomicWrite(statePath, JSON.stringify({ sources: results, survey: surveyCache, extraction: review }));
    if (previousRelease && manifest.cadenceHours === cadence && semantic(previousRelease) === semantic(current)) return { manifest, changed: false };
    current.publishedAt = time().toISOString();
    const id = createHash('sha256').update(JSON.stringify(current)).digest('hex').slice(0, 24);
    const history = [...manifest.history, { id, date: current.publishedAt, slot: schedule.slot }];
    const next = { schema: 1, mode, release: id, lastPublished: current.publishedAt,
      nextScheduled: schedule.next, cadenceHours: cadence, history };
    if (!manifestIsValid(next)) throw new Error('invalid_release_manifest');
    await atomicWrite(join(releases, id + '.json'), JSON.stringify(current));
    await atomicWrite(manifestFile, JSON.stringify(next));
    return { manifest: next, changed: true };
  } finally {
    await acquired.close();
    await unlink(lock);
  }
}
