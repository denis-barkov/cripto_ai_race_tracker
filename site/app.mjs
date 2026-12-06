import { settings, lenses, questions } from '../config/application.mjs';
import { evidence, defenses } from '../config/evidence.mjs';
import { releasePath, manifestIsValid } from '../config/publication.mjs';
import { repaintRace, updateRace } from './race-controls.mjs';
import { byId, el, formatDate, fmt, link } from './dom.mjs';
import './wizard.mjs';

const theme = byId('theme');
const themePreference = matchMedia('(prefers-color-scheme: dark)');
let manifest;
let current;
let polling = false;
let archiveRequest = 0;

try {
  const preference = localStorage.getItem('crypto-race-theme');
  if (['light', 'dark'].includes(preference)) document.documentElement.dataset.theme = preference;
} catch { /* Storage is optional. */ }
const isDark = () => (document.documentElement.dataset.theme ?? (themePreference.matches ? 'dark' : 'light')) === 'dark';
function refreshTheme() {
  theme.setAttribute('aria-label', isDark() ? 'Switch to light theme' : 'Switch to dark theme');
  repaintRace();
}
theme.addEventListener('click', () => {
  const next = isDark() ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('crypto-race-theme', next); } catch { /* Storage is optional. */ }
  refreshTheme();
});
themePreference.addEventListener('change', refreshTheme);
refreshTheme();

function card(kicker, title, detail, source) {
  const article = el('article', undefined, 'card');
  article.append(el('p', kicker, 'eyebrow'), el('h3', title), el('p', detail));
  if (source) article.append(link(source.url, 'Source ↗'));
  return article;
}

function renderEvidence() {
  const items = current?.evidence ?? evidence;
  byId('evidence-cards').replaceChildren(...items.map(item => {
    const row = el('details', undefined, 'research-row');
    row.append(el('summary', item.title), el('p', [item.class, item.organization, item.date].filter(Boolean).join(' · ')),
      el('p', item.summary), link(item.url, 'Open primary source ↗'));
    return row;
  }));
  const defenseRows = (current?.defenses ?? defenses).map(item => {
    const source = items.find(source => source.id === item.evidenceId);
    const row = el('details', undefined, 'defense-row');
    const heading = el('summary');
    const title = el('span', item.title);
    const stages = el('span', undefined, 'defense-rail');
    for (const label of ['Research', 'Proposal', 'Implementation', 'Testing', 'Activation', 'Adoption']) {
      const mark = el('i');
      mark.title = label;
      mark.setAttribute('aria-hidden', 'true');
      mark.classList.toggle('reached', label === 'Research' || label === 'Proposal' && item.stage === 'Proposal');
      stages.append(mark);
    }
    stages.setAttribute('aria-hidden', 'true');
    heading.append(el('small', lenses[item.network].symbol), title, el('small', item.stage, 'stage'), stages);
    row.append(heading, el('p', source?.summary));
    if (source) row.append(link(source.url, 'View milestone ↗'));
    return row;
  });
  byId('defense-cards').replaceChildren(...defenseRows);
  const list = byId('sources');
  const sources = current?.sources ?? [];
  list.replaceChildren(...sources.map(source => {
    const item = el('li');
    item.append(link(source.url, source.organization + ' · ' + source.id),
      document.createTextNode(' — ' + source.status.replaceAll('_', ' ') + ' · checked ' + formatDate(source.checkedAt) +
        ' · last successful retrieval ' + formatDate(source.lastSuccess) + ' · latest source date ' + formatDate(source.lastPublication)));
    return item;
  }));
  const counts = current?.counts;
  byId('source-counts').textContent = counts
    ? (current.mode === 'fixture' ? 'Demo checks · ' : '') + counts.succeeded + ' of ' + counts.monitored + ' successful checks · ' + counts.newFindings + ' newly matched headlines'
    : 'Awaiting the first scheduled collection.';
  const findings = current?.findings ?? [];
  byId('findings').replaceChildren(...(findings.length ? findings.map(item => {
    const entry = el('li');
    entry.append(link(item.url, item.title), document.createTextNode(' · ' + formatDate(item.publishedAt)));
    return entry;
  }) : [el('li', 'No matched headlines in the current snapshot.')]));
  const metrics = [
    ['price', 'BTC/USD', value => '$' + fmt.format(value)],
    ['height', 'Block height', fmt.format],
    ['pending', 'Pending transactions', fmt.format],
  ];
  byId('metrics').replaceChildren(...metrics.map(([id, name, format]) => {
    const value = current?.metrics[id];
    return card(name, value ? format(value.value) : 'Unavailable',
      value ? (value.stale ? 'Stale · ' : '') + formatDate(value.observedAt) : 'Waiting for a validated reading',
      sources.find(source => source.id === id));
  }));
  const corrections = current?.corrections ?? [];
  byId('corrections').textContent = corrections.length
    ? corrections.map(item => item.date + ' · ' + item.reason + ' · previous entry: ' + item.previous).join(' | ') : 'No published corrections.';
}

const communityDay = byId('community-day');
function renderCommunity() {
  const data = current?.community;
  const isDemo = current?.mode === 'fixture' && Boolean(current.demo);
  const form = byId('form-link');
  const configured = typeof data?.formUrl === 'string' &&
    /^https:\/\/(?:forms\.gle\/[\w-]+|docs\.google\.com\/forms\/d\/(?:e\/)?[\w-]+\/viewform\/?)$/.test(data.formUrl);
  form.hidden = !configured;
  byId('form-unavailable').hidden = configured;
  byId('form-unavailable').textContent = isDemo ? 'Simulated opinions' : 'Survey unavailable';
  if (configured) form.href = data.formUrl;
  else form.removeAttribute('href');

  const previous = communityDay.value;
  const days = data?.status === 'published'
    ? [{ day: data.day, accounts: data.accounts, outlook: data.distributions[0] }, ...data.history] : [];
  communityDay.hidden = days.length < 2;
  communityDay.replaceChildren(...days.map(entry => {
    const option = el('option', entry.day.slice(5));
    option.value = entry.day;
    return option;
  }));
  if (days.some(entry => entry.day === previous)) communityDay.value = previous;
  renderCommunityBars(days);
}
function renderCommunityBars(days) {
  const data = current?.community;
  const results = byId('community-results');
  results.replaceChildren();
  const entry = days.find(day => day.day === communityDay.value);
  if (!entry) {
    const message = data?.status === 'suppressed' ? 'Waiting for at least ' + data.minimum + ' valid accounts.'
      : data?.status === 'unavailable' ? 'Participation data is temporarily unavailable.' : 'Waiting for the first survey results.';
    results.append(el('p', message, 'muted'));
    return;
  }
  results.append(el('p', fmt.format(entry.accounts) + ' accounts · ' + entry.day + ' UTC', 'community-total'));
  if (!entry.outlook) {
    results.append(el('p', 'Distribution withheld for small groups.', 'muted'));
    return;
  }
  const list = el('div', undefined, 'poll');
  entry.outlook.forEach((count, index) => {
    const label = questions[0].options[index];
    const percent = Math.round(100 * count / entry.accounts);
    const row = el('div', undefined, 'poll-row');
    const heading = el('div');
    heading.append(el('span', label), el('strong', percent + '%'));
    const meter = el('meter');
    meter.max = entry.accounts;
    meter.value = count;
    meter.setAttribute('aria-label', label);
    meter.setAttribute('aria-valuetext', count + ' accounts');
    row.append(heading, meter);
    list.append(row);
  });
  results.append(list);
  if (entry.day !== data.day) return;
  const additional = questions.slice(1).flatMap((question, index) => {
    const counts = data.distributions[index + 1];
    if (!counts) return [];
    const list = el('ul');
    question.options.forEach((option, choice) => list.append(el('li', option + ' · ' + counts[choice])));
    return [el('p', question.title), list];
  });
  if (additional.length || data.participation || data.changes || data.moderation || data.submissions !== null) {
    const detail = el('details', undefined, 'disclosure participation');
    detail.append(el('summary', 'Participation details'));
    if (data.submissions !== null) detail.append(el('p', fmt.format(data.submissions) + ' submissions'));
    if (data.participation) detail.append(el('p', data.participation.newAccounts + ' new · ' + data.participation.returning + ' returning accounts'));
    if (data.changes) detail.append(el('p', data.changes.changed + ' of ' + data.changes.matched + ' matched accounts changed their outlook'));
    if (data.moderation) detail.append(el('p', data.moderation.excluded + ' excluded submissions · ' + data.moderation.restrictions + ' active restrictions'));
    detail.append(...additional);
    results.append(detail);
  }
}
communityDay.addEventListener('change', renderCommunity);

document.querySelector('a[href="#methodology"]').addEventListener('click', () => { byId('methodology').open = true; });

async function dataFrom(path) {
  const response = await fetch(path, { signal: AbortSignal.timeout(settings.requestTimeoutMs) });
  if (!response.ok) throw new Error('Load failed');
  return response.json();
}

const archive = byId('archive-select');
async function showArchive() {
  const version = ++archiveRequest;
  const summary = byId('snapshot-summary');
  const entry = manifest?.history.find(entry => entry.id === archive.value);
  if (!entry) return;
  const path = releasePath(entry.id);
  byId('snapshot-download').href = path;
  summary.textContent = 'Loading snapshot…';
  try {
    const release = entry.id === manifest.release ? current : await dataFrom(path);
    if (version !== archiveRequest) return;
    summary.textContent = formatDate(release.publishedAt) + (release.mode === 'fixture' ? ' · Simulated snapshot' :
      ' · ' + release.comparison.bitcoin.status + ' · original forecast: ' + release.comparison.bitcoin.forecast);
  } catch { if (version === archiveRequest) summary.textContent = 'This snapshot could not be loaded.'; }
}
archive.addEventListener('change', showArchive);
byId('archive').addEventListener('toggle', () => { if (byId('archive').open) void showArchive(); });

function renderArchive() {
  byId('archive-empty').hidden = Boolean(manifest.release);
  byId('archive-controls').hidden = !manifest.release;
  const selected = archive.value;
  archive.replaceChildren(...[...manifest.history].reverse().map(entry => {
    const option = el('option', formatDate(entry.date));
    option.value = entry.id;
    return option;
  }));
  if (manifest.history.some(entry => entry.id === selected)) archive.value = selected;
  if (byId('archive').open) void showArchive();
}

function tick() {
  const output = byId('countdown');
  if (!manifest) return;
  const seconds = Math.ceil((Date.parse(manifest.nextScheduled) - Date.now()) / 1000);
  output.textContent = seconds <= 0 ? 'Awaiting next update' : [
    Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60,
  ].map(value => String(value).padStart(2, '0')).join(':');
}

async function refresh() {
  if (polling) return;
  polling = true;
  const notice = byId('notice');
  try {
    const result = await dataFrom('/data/manifest.json');
    if (!manifestIsValid(result)) throw new Error('Invalid manifest');
    const updated = !manifest || result.release !== manifest.release;
    if (updated) {
      const release = result.release ? await dataFrom(releasePath(result.release)) : undefined;
      if (release && (release.schema !== 1 || release.mode !== result.mode || !release.comparison?.bitcoin)) {
        throw new Error('Invalid release');
      }
      current = release;
    }
    manifest = result;
    notice.hidden = result.mode === 'live';
    byId('demo-tag').hidden = result.mode !== 'fixture';
    notice.textContent = result.mode === 'fixture' ? 'Simulated history, network readings and community votes.' :
      'The first scheduled collection is pending. Curated evidence remains available below.';
    byId('last-update').textContent = result.lastPublished ? 'Published ' + formatDate(result.lastPublished) : 'Awaiting first publication';
    byId('next-update').textContent = 'Scheduled ' + formatDate(result.nextScheduled);
    if (updated) {
      updateRace(current);
      renderEvidence();
      renderArchive();
      renderCommunity();
    }
    tick();
  } catch {
    notice.hidden = false;
    notice.textContent = current ? 'Update check failed. Showing the last loaded snapshot.' : 'The current snapshot could not be loaded. Curated evidence remains available.';
    if (!manifest) byId('countdown').textContent = 'Schedule unavailable';
  } finally { polling = false; }
}

updateRace();
renderEvidence();
renderCommunity();
void refresh();
setInterval(tick, 1000);
setInterval(() => { if (!document.hidden) void refresh(); }, settings.manifestPollMs);
