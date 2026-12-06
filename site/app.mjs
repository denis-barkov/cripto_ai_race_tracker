import { settings, lenses, questions } from '../config/application.mjs';
import { evidence, defenses } from '../config/evidence.mjs';
import { releasePath, manifestIsValid } from '../config/publication.mjs';
import { drawScenario } from './chart.mjs';
import { byId, el, formatDate, fmt, link } from './dom.mjs';
import './wizard.mjs';

const observed = byId('observed');
const future = byId('future');
const network = byId('network');
const canvas = byId('race-canvas');
const theme = byId('theme');
const themePreference = matchMedia('(prefers-color-scheme: dark)');
let manifest;
let current;
let mode = 'observed';
let polling = false;
let archiveRequest = 0;

try {
  const preference = localStorage.getItem('crypto-race-theme');
  if (['light', 'dark'].includes(preference)) document.documentElement.dataset.theme = preference;
} catch { /* Storage is optional. */ }
const isDark = () => (document.documentElement.dataset.theme ?? (themePreference.matches ? 'dark' : 'light')) === 'dark';
function refreshTheme() {
  theme.setAttribute('aria-label', isDark() ? 'Switch to light theme' : 'Switch to dark theme');
  drawScenario(canvas);
}
theme.addEventListener('click', () => {
  const next = isDark() ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('crypto-race-theme', next); } catch { /* Storage is optional. */ }
  refreshTheme();
});
themePreference.addEventListener('change', refreshTheme);
refreshTheme();

function renderView() {
  const selected = network.value;
  const lens = lenses[selected];
  if (!lens) return;
  const historical = mode === 'observed';
  observed.setAttribute('aria-pressed', String(historical));
  future.setAttribute('aria-pressed', String(!historical));
  canvas.hidden = historical;
  byId('empty-chart').hidden = !historical;
  byId('chart-text').textContent = historical
    ? 'Observed axis · compatible logical qubits over time. A matched workload, reliability and runtime are required before plotting two lines.'
    : 'Hypothetical normalized resources (log scale) · orange dashed capability, teal dotted requirement. Shading spans gradual to rapid assumptions. Calibrated forecast: not estimable.';
  byId('mechanism').textContent = lens.mechanism;
  byId('explanation').textContent = lens.explanation;
  byId('verdict-title').textContent = current?.comparison[selected]?.status ?? 'Insufficient evidence';
  const milestones = (current?.evidence ?? evidence).filter(item => item.networks.includes(selected));
  const date = milestones.map(item => item.date).filter(Boolean).sort().at(-1);
  byId('evidence-date').textContent = date ? 'Latest dated evidence · ' + date : 'Evidence date unavailable';
  byId('milestones').replaceChildren(...milestones.map(item => link('#' + item.id, item.title + ' ↗')));
  drawScenario(canvas);
}
observed.addEventListener('click', () => { mode = 'observed'; renderView(); });
future.addEventListener('click', () => { mode = 'future'; renderView(); });
network.addEventListener('change', renderView);
new ResizeObserver(() => drawScenario(canvas)).observe(canvas);

function card(kicker, title, detail, source) {
  const article = el('article', undefined, 'card');
  article.append(el('p', kicker, 'eyebrow'), el('h3', title), el('p', detail));
  if (source) article.append(link(source.url, 'Source ↗'));
  return article;
}

function renderEvidence() {
  const items = current?.evidence ?? evidence;
  const cards = items.map(item => {
    const article = card(item.class, item.title,
      [item.organization, item.date, item.summary].filter(Boolean).join(' · '), item);
    article.id = item.id;
    return article;
  });
  byId('evidence-cards').replaceChildren(...cards);
  byId('defense-cards').replaceChildren(...(current?.defenses ?? defenses).map(item => {
    const source = items.find(source => source.id === item.evidenceId);
    return card(lenses[item.network].name + ' · ' + item.stage, item.title, source?.summary, source);
  }));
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
    ? counts.succeeded + ' of ' + counts.monitored + ' successful checks · ' + counts.newFindings + ' newly matched headlines'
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

function renderCommunity() {
  const data = current?.community;
  const form = byId('form-link');
  const configured = typeof data?.formUrl === 'string' &&
    /^https:\/\/(?:forms\.gle\/[\w-]+|docs\.google\.com\/forms\/d\/(?:e\/)?[\w-]+\/viewform\/?)$/.test(data.formUrl);
  form.hidden = !configured;
  byId('form-unavailable').hidden = configured;
  if (configured) form.href = data.formUrl;
  else form.removeAttribute('href');
  const results = byId('community-results');
  results.replaceChildren();
  if (data?.status !== 'published') {
    const message = data?.status === 'suppressed' ? 'Waiting for at least ' + data.minimum + ' valid accounts on ' + data.day + ' UTC.'
      : data?.status === 'unavailable' ? 'Participation data is temporarily unavailable.' : 'Participation totals will appear after the survey opens.';
    results.append(el('h3', 'Daily opinions'), el('p', message));
    return;
  }
  results.append(el('h3', fmt.format(data.accounts) + ' valid accounts'), el('p', data.day + ' UTC'));
  if (data.submissions !== null) results.append(el('p', fmt.format(data.submissions) + ' raw submissions · ' +
    (data.submissions / data.accounts).toFixed(1) + ' per valid account'));
  const detail = el('details', undefined, 'disclosure');
  detail.append(el('summary', 'Participation and trends'));
  if (data.participation) detail.append(el('p', data.participation.newAccounts + ' new · ' + data.participation.returning + ' returning accounts'));
  if (data.changes) detail.append(el('p', data.changes.changed + ' of ' + data.changes.matched + ' matched accounts changed their outlook'));
  if (data.moderation) detail.append(el('p', data.moderation.excluded + ' excluded submissions · ' + data.moderation.restrictions + ' active restrictions'));
  for (const [index, question] of questions.entries()) {
    const counts = data.distributions[index];
    detail.append(el('p', question.title));
    if (counts) {
      const list = el('ul');
      question.options.forEach((option, i) => list.append(el('li', option + ' · ' + counts[i])));
      detail.append(list);
    } else detail.append(el('p', 'Distribution withheld for small groups.'));
  }
  if (data.history.length) {
    const list = el('ul');
    data.history.forEach(item => list.append(el('li', item.day + ' UTC · ' + item.accounts + ' accounts' +
      (item.outlook ? ' · ' + questions[0].options.map((option, index) => option + ' ' + item.outlook[index]).join(' · ') : ' · outlook withheld'))));
    detail.append(el('p', 'Recent published days'), list);
  }
  results.append(detail);
}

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
    summary.textContent = formatDate(release.publishedAt) + ' · ' + release.comparison.bitcoin.status +
      ' · original forecast: ' + release.comparison.bitcoin.forecast;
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
    if (result.release !== manifest?.release) {
      const release = result.release ? await dataFrom(releasePath(result.release)) : undefined;
      if (release && (release.schema !== 1 || release.mode !== result.mode || !release.comparison?.bitcoin)) {
        throw new Error('Invalid release');
      }
      current = release;
    }
    manifest = result;
    notice.hidden = result.mode === 'live';
    notice.textContent = result.mode === 'fixture' ? 'Local fixture mode · network readings are sample values.' :
      'The first scheduled collection is pending. Curated evidence remains available below.';
    byId('last-update').textContent = result.lastPublished ? 'Published ' + formatDate(result.lastPublished) : 'Awaiting first publication';
    byId('next-update').textContent = 'Scheduled ' + formatDate(result.nextScheduled);
    renderView();
    renderEvidence();
    renderArchive();
    renderCommunity();
    tick();
  } catch {
    notice.hidden = false;
    notice.textContent = current ? 'Update check failed. Showing the last loaded snapshot.' : 'The current snapshot could not be loaded. Curated evidence remains available.';
    if (!manifest) byId('countdown').textContent = 'Schedule unavailable';
  } finally { polling = false; }
}

renderView();
renderEvidence();
renderCommunity();
void refresh();
setInterval(tick, 1000);
setInterval(() => { if (!document.hidden) void refresh(); }, settings.manifestPollMs);
