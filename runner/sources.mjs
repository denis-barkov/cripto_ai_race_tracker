import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { settings } from '../config/application.mjs';
import { sources } from '../config/sources.mjs';
import { request, safeFailure } from './http.mjs';

const parser = new XMLParser({ ignoreAttributes: false, processEntities: false, parseTagValue: false });
const relevant = /post.quantum|quantum.{0,45}(crypt|signatur|blockchain|bitcoin|ethereum|error correct|fault toleran)|logical qubit|secp256k1|pay.to.merkle.root|BIP.?36[01]|cryptanalys/i;
const asArray = value => Array.isArray(value) ? value : value === undefined ? [] : [value];
const extractText = value => {
  const text = typeof value === 'string' ? value : value?.['#text'];
  return typeof text === 'string' ? text.trim() : '';
};

export function parseFeed(text, source, now) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text) || XMLValidator.validate(text) !== true) throw new Error('invalid_feed');
  const xml = parser.parse(text);
  const root = xml.feed ?? xml.rss?.channel ?? xml['rdf:RDF'];
  if (!root || typeof root !== 'object') throw new Error('invalid_feed');
  const items = [];
  let lastPublication = null;
  for (const entry of asArray(root.entry ?? root.item)) {
    const title = extractText(entry.title).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 240);
    const date = Date.parse(extractText(entry.published ?? entry.pubDate ?? entry['dc:date'] ?? entry.updated));
    if (!Number.isFinite(date) || date > now.getTime() + 86_400_000) continue;
    const publishedAt = new Date(date).toISOString();
    if (!lastPublication || publishedAt > lastPublication) lastPublication = publishedAt;
    if (!relevant.test(title)) continue;
    const link = asArray(entry.link).find(item => item?.['@_href'] && (!item['@_rel'] || item['@_rel'] === 'alternate'));
    try {
      const url = new URL(link?.['@_href'] ?? extractText(entry.link), source.url);
      if (url.protocol !== 'https:' || url.username || url.password || url.href === source.url || url.href.length > 400) continue;
      url.hash = '';
      url.search = '';
      items.push({ title, url: url.href, publishedAt, sourceId: source.id });
    } catch { /* Skip entries with invalid links. */ }
  }
  return { items: items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 12), lastPublication };
}

export function parseMetric(text, type, now) {
  const payload = JSON.parse(text);
  const value = type === 'price' ? payload?.USD : type === 'pending' ? payload?.count : payload;
  const date = type === 'price' ? payload?.time * 1000 : now.getTime();
  if (!Number.isFinite(value) || value < 0 || !Number.isSafeInteger(value) && type !== 'price' ||
      type === 'price' && value === 0 || !Number.isFinite(date) || date < 1 ||
      date > now.getTime() + 300_000) throw new Error('invalid_metric');
  return { value, observedAt: new Date(date).toISOString() };
}

async function readSource(source, previous, options) {
  const { now, fetcher } = options;
  const headers = { 'User-Agent': 'TheCryptoRace/0.0.1' };
  if (previous?.etag) headers['If-None-Match'] = previous.etag;
  if (previous?.modified) headers['If-Modified-Since'] = previous.modified;
  const checkedAt = now.toISOString();
  try {
    const response = await request(source.endpoint, { headers, fetcher });
    if (response.status === 304 && !previous?.lastSuccess) throw new Error('unexpected_not_modified');
    if (response.status === 304) return { ...previous, checkedAt, lastSuccess: checkedAt, status: 'unchanged' };
    const parsed = source.type === 'feed' ? parseFeed(response.text, source, now) : { metric: parseMetric(response.text, source.type, now) };
    return { ...parsed, checkedAt, lastSuccess: checkedAt, status: 'ok', etag: response.headers.get('etag'), modified: response.headers.get('last-modified') };
  } catch (error) {
    return { ...previous, checkedAt, status: safeFailure(error) };
  }
}

export async function collectSources(previous, options, registry = sources) {
  const enabled = registry.filter(source => source.enabled);
  const results = {};
  for (let offset = 0; offset < enabled.length; offset += settings.sourceConcurrency) {
    const batch = enabled.slice(offset, offset + settings.sourceConcurrency);
    const entries = await Promise.all(batch.map(async source => [source.id, await readSource(source, previous[source.id], options)]));
    Object.assign(results, Object.fromEntries(entries));
  }
  return results;
}

export function publicSources(registry, results) {
  return registry.map(source => {
    const current = results[source.id];
    return { ...source, checkedAt: current?.checkedAt ?? null, lastSuccess: current?.lastSuccess ?? null,
      lastPublication: current?.lastPublication ?? current?.metric?.observedAt ?? null, status: current?.status ?? 'pending' };
  });
}
