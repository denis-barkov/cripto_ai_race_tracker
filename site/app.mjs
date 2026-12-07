import { updateSharing } from './share.mjs';
import { editorialDevelopments } from '../config/science.mjs';
import { publicFormUrl } from '../config/community.mjs';
import { defenseName, defenseRoadmap } from './defense-roadmap.mjs';
import { settings, lenses, questions } from '../config/application.mjs';
import { evidence, defenses } from '../config/evidence.mjs';
import { technologyScenarios } from '../config/scenario.mjs';
import { releasePath, manifestIsValid } from '../config/publication.mjs';
import { repaintRace, updateRace } from './race-controls.mjs';
import { byId, el, formatDate, fmt, link } from './dom.mjs';
import { drawCommunityTrend } from './community-trend.mjs';
import { version } from '../package.json';

const theme = byId('theme');
let manifest;
let current;
let polling = false;
let archiveRequest = 0;
let publicConfig = {};
const monthAndYear = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' });
const developmentTime = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' });
const developmentDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function renderPublicFeatures() {
  const knownHeadlines = new Map(editorialDevelopments.map(item => [item.url, item.title]));
  const available = current?.developments;
  const editorial = available?.length ? [editorialDevelopments[0], ...available] : available ?? editorialDevelopments;
  const items = [...new Map(editorial.map(item => [item.url, { ...item, title: knownHeadlines.get(item.url) ?? item.title }])).values()]
    .filter(item => item.date).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const today = new Date().toISOString().slice(0, 10);
  const aiDisclosure = evidence.find(entry => entry.id === 'ai-labs-disclosure').url;
  byId('ai-evidence-link').href = items.some(item => item.url === aiDisclosure) ? '#ai-disclosure' : aiDisclosure;
  byId('latest-content').hidden = byId('latest-panel').hidden = !items.length;
  byId('latest-title').textContent = items.some(item => item.date.slice(0, 10) === today) ? 'Today’s Latest' : 'Latest Developments';
  byId('latest-stories').replaceChildren(...items.map(item => {
    const row = el('li');
    if (item.url === aiDisclosure) row.id = 'ai-disclosure';
    const date = new Date(item.date);
    const time = item.date.includes('T') && date.toISOString().slice(11, 19) !== '00:00:00'
      ? ' · ' + developmentTime.format(date) + ' UTC' : '';
    row.append(document.createTextNode(developmentDate.format(date) + time + ' · '), link(item.url, item.title));
    return row;
  }));
  byId('author').textContent = publicConfig.author ?? byId('author').textContent;
  for (const [field, id, container] of [['linkedin', 'linkedin-link', 'personal-contact'], ['stripe', 'stripe-link', 'personal-support'],
    ['github', 'github-link', 'repository'], ['x', 'x-link', 'x-link']]) {
    const anchor = byId(id);
    const url = publicConfig[field];
    byId(container).hidden = !url;
    if (url) { anchor.href = url; anchor.rel = 'noopener noreferrer'; }
    else anchor.removeAttribute('href');
  }
  const extractions = current?.extractions ?? [];
  byId('extraction-library').hidden = !extractions.length;
  byId('extraction-list').replaceChildren(...extractions.map(record => {
    const row = el('li');
    // Show bounded, source-verbatim measurements. Model-authored analysis stays out of the public assessment.
    const summary = [record.date?.slice(0, 10), record.measurements.join(' · ')].filter(Boolean).join(' · ');
    row.append(link(record.url, summary || 'Read the original publication ↗'));
    return row;
  }));
  updateSharing(publicConfig, current, items);
}

try {
  const preference = localStorage.getItem('crypto-race-theme');
  if (['light', 'dark'].includes(preference)) document.documentElement.dataset.theme = preference;
} catch { /* Storage is optional. */ }
const isDark = () => document.documentElement.dataset.theme !== 'light';
function refreshTheme() {
  theme.setAttribute('aria-label', isDark() ? 'Switch to light theme' : 'Switch to dark theme');
  theme.textContent = isDark() ? '☼' : '☾';
  repaintRace();
  repaintCommunity();
}
theme.addEventListener('click', () => {
  const next = isDark() ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('crypto-race-theme', next); } catch { /* Storage is optional. */ }
  refreshTheme();
});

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
    row.id = 'citation-' + item.id;
    const when = item.date ? [item.dateLabel, item.date].filter(Boolean).join(' ') : 'Living document';
    row.append(el('summary', item.title), el('p', [item.class, item.organization, when].join(' · ')),
      el('p', item.summary), citation(item));
    return row;
  }));
  const references = new Map([...evidence, ...items].map(item => [item.id, item]));
  const themes = [
    ['AI', 'ncsc-ai-pq', 'AI can help researchers look for weaknesses', 'There’s no measured speedup for breaking the signatures we track.'],
    ['Quantum computing', 'ibm-roadmap', 'Hardware makers are aiming for bigger machines', 'IBM’s announced targets help us model what could change.'],
    ['Blockchain defenses', 'eth-pq-update', 'Developers are working on stronger protection', 'Ethereum has outlined plans for a future upgrade.'],
  ];
  byId('race-intelligence').replaceChildren(...themes.map(([title, id, headline, takeaway]) => {
    const item = references.get(id);
    const card = el('article', undefined, 'evidence-theme');
    const details = el('details', undefined, 'inline-details info-disclosure');
    details.append(el('summary', 'What the source says'), el('p', item.summary), citation(item));
    card.append(el('p', title, 'overline'), el('h3', headline), el('p', takeaway), details);
    return card;
  }));
  byId('technology-cards').replaceChildren(...Object.values(technologyScenarios).map(tech => {
    const card = el('article', undefined, 'evidence-theme');
    const item = references.get(tech.evidenceId);
    const details = el('details', undefined, 'inline-details info-disclosure');
    details.append(el('summary', 'Evidence and assumptions'), el('p', tech.measurement), el('p', tech.comparison), citation(item));
    card.append(el('h3', tech.label), el('p', tech.takeaway), details);
    return card;
  }));
  const sourceIds = ['nist-classical', 'ncsc-ai-pq', 'ibm-roadmap', 'secp256k1-estimate', 'nist-pq', 'eth-pq-security', 'bip-360', 'bip-361'];
  byId('methodology-citations').replaceChildren(...sourceIds.map(id => {
    const item = references.get(id);
    return link(item.url, item.title + ' ↗');
  }));
  renderDefenses();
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
    ['height', 'Latest block number', fmt.format],
    ['pending', 'Transactions waiting to confirm', fmt.format],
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

function citation(item) {
  return link(item.url, item.organization + ' ↗');
}

function renderDefenses() {
  const network = byId('network').value;
  byId('defense-network').textContent = lenses[network]?.name ?? 'All tracked networks';
  const rows = (current?.defenses ?? defenses).filter(item => network === 'overview' || item.network === network);
  const items = current?.evidence ?? evidence;
  byId('defense-cards').replaceChildren(...rows.map(item => {
    const source = items.find(entry => entry.id === item.evidenceId);
    const update = items.find(entry => entry.id === item.updateId);
    const row = el('article', undefined, 'defense-row');
    const title = el('div', undefined, 'defense-title');
    title.append(el('h3', (network === 'overview' ? lenses[item.network].name + ' · ' : '') + defenseName(item)), el('span', item.stage, 'stage'));
    row.append(title, defenseRoadmap(item.stage));
    const details = el('details', undefined, 'research-row info-disclosure');
    details.append(el('summary', 'Latest development and next steps'), el('strong', item.title), el('p', source?.summary));
    if (update) details.append(el('p', (update.date ?? '') + ' · ' + update.summary), citation(update));
    else if (source?.date) details.append(el('p', (source.dateLabel ?? 'Source date') + ' · ' + source.date));
    if (item.next) details.append(el('p', 'Next step · ' + item.next));
    if (source) details.append(citation(source));
    row.append(details);
    return row;
  }));
}
byId('network').addEventListener('change', renderDefenses);

const communityDay = byId('community-day');
const communityCanvas = byId('community-canvas');
let trend = [];
function repaintCommunity() {
  if (!byId('community-trend').hidden) drawCommunityTrend(communityCanvas, trend, communityDay.value);
}
new ResizeObserver(repaintCommunity).observe(communityCanvas);
function renderCommunity() {
  const data = current?.community;
  const isDemo = current?.mode === 'fixture' && Boolean(current.demo);
  const form = byId('form-link');
  const url = publicFormUrl(data?.formUrl);
  const visible = isDemo || ['published', 'suppressed'].includes(data?.status) || Boolean(url && data?.status === 'awaiting_results');
  byId('community').hidden = byId('community-nav').hidden = !visible;
  form.hidden = !url;
  byId('community-demo-tag').hidden = !isDemo;
  if (url) form.href = url;
  else form.removeAttribute('href');
  const freshness = byId('community-freshness');
  freshness.hidden = !visible || !data?.stale;
  freshness.textContent = data?.stale ? 'Showing the last available update · ' + formatDate(data.checkedAt) : '';
  if (!visible) {
    trend = [];
    byId('community-trend').hidden = true;
    return;
  }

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
  trend = days.toReversed();
  byId('community-trend').hidden = trend.filter(entry => entry.outlook).length < 2;
  const selected = days.find(entry => entry.day === communityDay.value);
  byId('community-trend-text').textContent = selected?.outlook
    ? selected.day + ' · ' + questions[0].options.map((label, index) => label + ' ' + Math.round(selected.outlook[index] / selected.accounts * 100) + '%').join(' · ')
    : 'The selected day has no published distribution.';
  repaintCommunity();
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
  const lead = Math.max(...entry.outlook);
  const tied = entry.outlook.filter(count => count === lead).length > 1;
  results.prepend(el('p', tied ? 'Opinions are tied' : 'Leading outlook · ' + questions[0].options[entry.outlook.indexOf(lead)], 'community-verdict'));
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

document.querySelectorAll('[data-open]').forEach(anchor => anchor.addEventListener('click', () => {
  const target = document.getElementById(anchor.hash.slice(1));
  if (target instanceof HTMLDetailsElement) target.open = true;
}));
const navLinks = [...document.querySelectorAll('nav a')];
for (const anchor of navLinks) anchor.addEventListener('click', () => {
  for (const item of navLinks) item.removeAttribute('aria-current');
  anchor.setAttribute('aria-current', 'location');
  if (anchor.hash === '#explore') byId('future').click();
});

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
  byId('edition-date').textContent = monthAndYear.format(new Date()) + ' · Independent Security Observatory';
  const output = byId('countdown');
  if (!manifest || publicConfig.automaticUpdates === false) return;
  const seconds = Math.ceil((Date.parse(manifest.nextScheduled) - Date.now()) / 1000);
  output.textContent = seconds <= 0 ? 'Update overdue' : [
    Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60,
  ].map(value => String(value).padStart(2, '0')).join(':');
}

function renderUpdateTiming() {
  const manual = publicConfig.automaticUpdates === false;
  byId('update-label').textContent = manual ? 'Last updated' : 'Next scheduled update';
  byId('last-update').hidden = manual;
  byId('last-update').textContent = manifest?.lastPublished ? 'Published ' + formatDate(manifest.lastPublished) : 'Awaiting first publication';
  byId('next-update').textContent = manual ? 'Updates are published manually.'
    : manifest ? 'Scheduled ' + formatDate(manifest.nextScheduled) : '';
  if (manual) byId('countdown').textContent = manifest?.lastPublished ? formatDate(manifest.lastPublished) : 'Unavailable';
  else tick();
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
    notice.hidden = result.mode !== 'unpublished';
    byId('demo-tag').hidden = result.mode !== 'fixture';
    notice.textContent = 'The first collection is pending. Curated evidence remains available below.';
    renderUpdateTiming();
    if (updated) {
      updateRace(current);
      renderEvidence();
      renderArchive();
      renderCommunity();
      renderPublicFeatures();
    }
  } catch {
    notice.hidden = false;
    notice.textContent = current ? 'Update check failed. Showing the last loaded snapshot.' : 'The current snapshot could not be loaded. Curated evidence remains available.';
    if (!manifest) byId('countdown').textContent = 'Unavailable';
  } finally { polling = false; }
}

refreshTheme();
updateRace();
renderEvidence();
renderCommunity();
renderPublicFeatures();
void dataFrom('/data/public.json').then(value => {
  publicConfig = value;
  if (value.gtmId && location.origin + '/' === value.site) {
    window.dataLayer ??= [];
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js', app_version: version });
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(value.gtmId);
    document.head.append(tag);
  }
  renderUpdateTiming();
  renderPublicFeatures();
}).catch(() => {});
void refresh();
setInterval(tick, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });
setInterval(() => { if (!document.hidden) void refresh(); }, settings.manifestPollMs);
