import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { XMLParser } from 'fast-xml-parser';
import { editorialDevelopments, quantumRoadmap, quantumStudy, reportedQuantity } from '../config/science.mjs';
import { request, safeFailure } from './http.mjs';
import { settings } from '../config/application.mjs';

const fields = {
  relevant: { type: 'boolean' },
  kind: { type: 'string', enum: ['demonstration', 'estimate', 'target', 'standard', 'development', 'other'] },
  mechanism: { type: 'string' }, architecture: { type: 'string' },
  achievedOn: { type: 'string' }, protectionStage: { type: 'string' },
  uncertainty: { type: 'string' }, modelRelevance: { type: 'string' },
  quote: { type: 'string' }, measurements: { type: 'array', items: { type: 'string' } },
};
const format = {
  type: 'json_schema', name: 'research_evidence', strict: true,
  schema: { type: 'object', properties: fields, required: Object.keys(fields), additionalProperties: false },
};
const normalize = value => value.replace(/\s+/g, ' ').trim();
const dateFrom = text => /^\d{4}-\d{2}-\d{2}(?:T\d\d:\d\d:\d\d(?:\.\d+)?Z)?$/.test(text) &&
  Number.isFinite(Date.parse(text)) ? text : '';
function containsMeasurement(quote, measurement) {
  const start = quote.indexOf(measurement);
  if (start < 0) return false;
  const before = quote[start - 1] ?? '';
  const after = quote[start + measurement.length] ?? '';
  return !(/^\d/.test(measurement) && /[\d.,]/.test(before)) &&
    !(/\d$/.test(measurement) && /[\d.,]/.test(after));
}
const digest = value => createHash('sha256').update(value).digest('hex');

export function reviewSettings(env) {
  const number = (name, fallback, min, max, integer = true) => {
    const value = env['OPENAI_' + name]?.trim() ? Number(env['OPENAI_' + name]) : fallback;
    if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
      throw new Error('invalid_openai_' + name.toLowerCase());
    }
    return value;
  };
  const model = env.OPENAI_MODEL || settings.ai.model;
  const standard = model === settings.ai.model;
  return {
    model,
    documents: number('DOCUMENTS_PER_RUN', settings.ai.documents, 1, 30),
    output: number('OUTPUT_TOKENS', settings.ai.output, 250, 3000),
    timeout: number('TIMEOUT_MS', settings.ai.timeout, 1000, 60000),
    retry: number('RETRY_LIMIT', settings.ai.retry, 0, 2),
    budget: number('MONTHLY_BUDGET_USD', settings.ai.budget, 0.01, 5, false),
    inputRate: number('INPUT_USD_PER_MILLION', standard ? settings.ai.inputRate : NaN, 0.001, 100, false),
    outputRate: number('OUTPUT_USD_PER_MILLION', standard ? settings.ai.outputRate : NaN, 0.001, 250, false),
  };
}

// Feed candidates must stay on an explicitly registered publisher host. Redirects are rejected by request().
const validationCodes = /^(?:article_text_unavailable|invalid_evidence_shape|unmatched_evidence_quote|unmatched_evidence_measurement|incomplete_evidence)$/;
const extractionFailure = error => validationCodes.test(error.message) ? error.message : safeFailure(error);

function documentsFor(findings, registry) {
  const trusted = [
    { ...editorialDevelopments.find(item => item.url === quantumStudy.source.url), contentUrl: 'https://arxiv.org/abs/2603.28846' },
    { url: quantumRoadmap.source.url, date: quantumRoadmap.source.date },
    ...editorialDevelopments.filter(item => item.url !== quantumStudy.source.url && !item.url.endsWith('.pdf')),
  ];
  const hosts = new Map(registry.filter(source => source.type === 'feed')
    .map(source => [source.id, new URL(source.url).hostname]));
  return [...new Map([...trusted, ...findings.filter(item => {
    const url = new URL(item.url);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password && hosts.get(item.sourceId) === url.hostname;
  }).map(item => ({ url: item.url, date: item.publishedAt, title: item.title }))].map(item => [item.url, item])).values()];
}

const entities = new XMLParser({ htmlEntities: true, parseTagValue: false });
export function extractText(html) {
  const stripped = html.replace(/<!--[\s\S]*?-->|<(script|style|nav|footer|svg)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ');
  const body = stripped.match(/<(?:article|main)\b[^>]*>([\s\S]*?)<\/(?:article|main)>/gi)?.join(' ') || stripped;
  const text = body.replace(/<[^>]+>/g, ' ').replace(/</g, '&lt;');
  return normalize(entities.parse('<text>' + text + '</text>').text || '').slice(0, settings.ai.contentChars);
}

export function validatedEvidence(value, document, text, now) {
  if (!value || typeof value.relevant !== 'boolean' || !fields.kind.enum.includes(value.kind) ||
      !Object.keys(fields).filter(key => !['relevant', 'measurements'].includes(key)).every(key => typeof value[key] === 'string') ||
      !Array.isArray(value.measurements) || value.measurements.length > 6) throw new Error('invalid_evidence_shape');
  if (!value.relevant) return null;
  const quote = normalize(value.quote);
  if (quote.length < 24 || quote.length > 240 || !text.includes(quote)) throw new Error('unmatched_evidence_quote');
  if (!value.measurements.every(entry => typeof entry === 'string' && entry.length <= 100 && /\d/.test(entry) &&
      containsMeasurement(quote, normalize(entry)))) throw new Error('unmatched_evidence_measurement');
  const { kind, mechanism, architecture, achievedOn, protectionStage, uncertainty, modelRelevance } = value;
  return {
    url: document.url, date: dateFrom(document.date || '') || null, collectedOn: now.toISOString().slice(0, 10),
    kind, quote, measurements: value.measurements.map(normalize),
    mechanism: mechanism.slice(0, 100), architecture: architecture.slice(0, 120),
    achievedOn: dateFrom(achievedOn) && (quote.includes(achievedOn) || achievedOn === document.date) ? achievedOn : null,
    protectionStage: protectionStage.slice(0, 60), uncertainty: uncertainty.slice(0, 220), modelRelevance: modelRelevance.slice(0, 160),
  };
}

export async function reviewEvidence({ findings, registry, env, previous, now, fetcher, persist }) {
  const config = reviewSettings(env);
  const instructions = await readFile(new URL('../prompts/evidence-review.txt', import.meta.url), 'utf8');
  const month = now.toISOString().slice(0, 7);
  const previousMonth = previous?.month === month ? previous : {};
  const state = { documents: { ...previous?.documents }, month, reserved: previousMonth.reserved ?? 0,
    estimatedBilled: previousMonth.estimatedBilled ?? 0, requests: previousMonth.requests ?? 0 };
  const today = now.toISOString().slice(0, 10);
  const candidates = documentsFor(findings, registry)
    .sort((a, b) => (state.documents[a.url]?.checked || '').localeCompare(state.documents[b.url]?.checked || ''))
    .slice(0, config.documents);
  for (const document of candidates) {
    const prior = state.documents[document.url];
    state.documents[document.url] = { ...prior, checked: now.toISOString() };
    try {
      const source = await request(document.contentUrl ?? document.url, {
        fetcher, headers: { Accept: 'text/html', 'User-Agent': 'TheCryptoRace/0.4.0' },
      });
      const content = extractText(source.text);
      if (content.length < 200) throw new Error('article_text_unavailable');
      const key = digest(JSON.stringify([instructions, config.model, format, document.contentUrl, content]));
      if (prior?.key === key || (prior?.failedOn === today && prior?.failedKey === key)) continue;
      const body = JSON.stringify({
        model: config.model, instructions, input: JSON.stringify({ ...document, content }),
        max_output_tokens: config.output, text: { format }, store: false,
        ...(config.model === settings.ai.model ? { reasoning: { effort: 'none' } } : {}),
      });
      // UTF-8 bytes plus envelope allowance conservatively overestimate input tokens for text.
      const reserve = Math.ceil((Buffer.byteLength(body) + 2048) * config.inputRate + config.output * config.outputRate);
      for (let attempt = 0; attempt <= config.retry; attempt++) {
        if (state.reserved + reserve > config.budget * 1_000_000) break;
        state.reserved += reserve;
        state.requests++;
        state.documents[document.url].failedOn = today;
        state.documents[document.url].failedKey = key;
        await persist(state);
        try {
          const response = JSON.parse((await request('https://api.openai.com/v1/responses', {
            method: 'POST', fetcher, timeout: config.timeout,
            headers: { Authorization: 'Bearer ' + env.OPENAI_API_KEY, 'Content-Type': 'application/json' }, body,
          })).text);
          const output = response.output?.flatMap(item => item.content ?? [])
            .filter(item => item.type === 'output_text').map(item => item.text).join('');
          if (!output || response.status === 'incomplete') throw new Error('incomplete_evidence');
          const record = validatedEvidence(JSON.parse(output), document, content, now);
          state.documents[document.url] = { key, checked: now.toISOString(), record };
          const usage = response.usage;
          if (Number.isSafeInteger(usage?.input_tokens) && usage.input_tokens >= 0 &&
              Number.isSafeInteger(usage?.output_tokens) && usage.output_tokens >= 0) {
            const estimate = Math.ceil(usage.input_tokens * config.inputRate + usage.output_tokens * config.outputRate);
            state.estimatedBilled += estimate;
            state.reserved += estimate - reserve;
          }
          await persist(state);
          break;
        } catch (error) {
          if (attempt === config.retry || !/^http_(429|5\d\d)$/.test(error.message)) throw error;
          await delay(500);
        }
      }
    } catch (error) {
      state.documents[document.url].failure = extractionFailure(error);
      console.warn(JSON.stringify({ event: 'evidence_processing_failed', severity: 'warn', reason: extractionFailure(error) }));
      await persist(state);
    }
  }
  return state;
}

export function publicExtractions(state) {
  return Object.values(state?.documents ?? {}).map(item => item.record).filter(Boolean)
    .sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 50)
    .map(({ url, date, collectedOn, measurements }) => ({ url, date, collectedOn, measurements, quantities: measurements.map(reportedQuantity).filter(Boolean) }));
}

// This conservative news feed only promotes short, verbatim results from identified primary publishers.
export function extractedDevelopments(state) {
  const editorialHosts = new Set(['research.google', 'www.ibm.com', 'blog.ethereum.org', 'www.nist.gov', 'www.nature.com']);
  return Object.values(state?.documents ?? {}).map(item => item.record).filter(record => record?.date &&
    record.measurements.length && ['demonstration', 'estimate', 'target'].includes(record.kind) &&
    record.quote.split(/\s+/).length <= 24 && record.quote.length <= 175 && !/[<>]/.test(record.quote) &&
    editorialHosts.has(new URL(record.url).hostname))
    .map(({ url, date, quote, kind }) => ({ url, date, title: kind[0].toUpperCase() + kind.slice(1) + ': ' + quote }));
}
