import { timelineLabel } from '../config/scenario.mjs';
import { lenses } from '../config/application.mjs';
import { drawRace } from './chart.mjs';
import { shareScenario } from './race-controls.mjs';
import { byId, formatDate, link } from './dom.mjs';

const dialog = byId('share-dialog');
const post = byId('share-post');
const download = byId('download-image');
const image = byId('share-image');
const native = byId('native-share');
const output = byId('share-status');
let config = {};
let release;
let headlines = [];
let file;
let imageUrl;

let renderNumber = 0;

function paintSummary({ title, scenario, timestamp, url, stories }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const context = canvas.getContext('2d');
  const palette = getComputedStyle(dialog);
  const color = name => palette.getPropertyValue(name).trim();
  const background = context.createLinearGradient(0, 630, 1200, 0);
  background.addColorStop(0, color('--bg'));
  background.addColorStop(1, color('--glow'));
  context.fillStyle = background;
  context.fillRect(0, 0, 1200, 630);
  const write = (text, x, y, size, paint = '--ink', maxWidth = 1200 - x - 54) => {
    context.font = '650 ' + size + 'px Inter Variable, system-ui';
    context.fillStyle = color(paint);
    if (context.measureText(text).width > maxWidth) {
      while (text && context.measureText(text + '…').width > maxWidth) text = text.slice(0, -1);
      text = text.trimEnd() + '…';
    }
    context.fillText(text, x, y);
  };

  context.fillStyle = color('--brand');
  context.beginPath();
  context.roundRect(48, 39, 8, 42, 4);
  context.fill();
  write(title, 74, 74, 50);
  if (scenario?.assumptions) {
    const { window, defenseLabel, defenseDates, customDefense } = scenario.assumptions;
    write([scenario.label, window, customDefense ? defenseDates : defenseLabel].join(' · '), 74, 113, 23, '--muted');
  }
  if (scenario?.kind === 'quantum' || scenario?.kind === 'conventional' || scenario?.kind === 'measured') {
    const height = stories.length ? 310 : 365;
    const chart = document.createElement('canvas');
    context.fillStyle = color('--surface');
    context.beginPath();
    context.roundRect(48, 136, 1104, height + 64, 23);
    context.fill();
    const frame = { width: 1072, height, palette };
    const conventional = scenario.kind === 'conventional';
    write(scenario.badge, 69, 177, 22, '--muted', 348);
    write(conventional ? '●  Work possible in a year' : scenario.kind === 'measured' ? '●  Lab result' : '●  Quantum computing', 430, 177, 22, '--capability', 350);
    write(conventional ? '– –  Work an attack needs' : '– –  Power an attack may need', 780, 177, 22, '--threshold', 360);
    drawRace(chart, scenario, frame);
    context.save();
    context.translate(67, 190 + height / 2);
    context.rotate(-Math.PI / 2);
    context.textAlign = 'center';
    write(scenario.units, 0, 0, 16, '--muted');
    context.restore();
    context.drawImage(chart, 64, 190);
  } else if (scenario?.kind === 'research') {
    write(scenario.label, 80, 128, 26, '--muted');
    context.strokeStyle = color('--line');
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(62, 163);
    context.lineTo(62, 163 + (scenario.milestones.length - 1) * 79);
    context.stroke();
    scenario.milestones.forEach((item, index) => {
      const y = 174 + index * 79;
      write('●', 54, y, 21, '--quantum');
      write(item.date + ' · ' + item.category, 85, y, 21, '--muted');
      write(item.title, 85, y + 34, 28);
    });
  } else {
    write('Explore the latest research', 74, 233, 44);
  }
  stories.forEach((item, index) => {
    const y = 546 + index * 31;
    write('•', 56, y, 24, '--brand');
    write(item.title, 79, y, 24);
  });
  if (timestamp) write('Data updated ' + timestamp, 56, 610, 19, '--muted', url ? 484 : 1080);
  if (url) write(url.replace(/\/$/, ''), timestamp ? 548 : 56, 610, 19, '--muted');
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}

export function updateSharing(publicConfig, current, developments) {
  config = publicConfig;
  release = current;
  headlines = developments;
}

async function openShare(general) {
  const request = ++renderNumber;
  clearImage();
  download.hidden = image.hidden = true;
  output.textContent = '';
  const url = config.site ?? new URL('/', location.href).href;
  const network = byId('network').value;
  const label = lenses[network]?.name ?? 'Blockchain';
  const title = 'The Crypto Race · AI vs. ' + label;
  const scenario = general ? null : shareScenario();
  const timestamp = release?.mode === 'live' && release.publishedAt ? formatDate(release.publishedAt) : '';
  byId('share-title').textContent = general ? 'Share Project' : byId('share-race-label').textContent;
  const assumptions = scenario?.assumptions;
  const result = scenario?.summary?.title ?? (scenario?.crossing
    ? 'The lines meet in this model · ' + timelineLabel(scenario.origin, scenario.crossing.year, scenario.projection.at(-1).year)
    : 'The lines stay apart in this time window.');
  const forecast = scenario?.projection?.length
    ? [scenario.label, scenario.badge, result].join(' · ')
    : scenario?.label ?? 'Explore the latest research.';
  post.value = general
    ? 'The Crypto Race tracks AI, quantum computing and blockchain security. Explore the evidence and run your own scenario.\n' + url
    : [title, forecast, scenario?.summary?.detail, scenario?.summary?.protection,
      assumptions && [assumptions.window, assumptions.defenseLabel, assumptions.defenseDates].filter(Boolean).join(' · '),
      assumptions && assumptions.inputs.filter(Boolean).join(' · '),
      timestamp ? 'Data updated ' + timestamp : '',
      ...headlines.slice(0, 2).map(item => item.title), url].filter(Boolean).join('\n');
  const encode = encodeURIComponent;
  const platform = (href, name) => {
    const anchor = link(href, name);
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    return anchor;
  };
  const shortPost = general ? post.value : [title, forecast, url].join('\n');
  byId('share-platforms').replaceChildren(
    platform('https://x.com/intent/tweet?text=' + encode(shortPost), 'X'),
    platform('https://www.linkedin.com/sharing/share-offsite/?url=' + encode(url), 'LinkedIn'),
    platform('https://www.reddit.com/submit?url=' + encode(url) + '&title=' + encode(general ? 'The Crypto Race' : title), 'Reddit'),
  );
  native.hidden = !navigator.share;
  dialog.showModal();
  if (general) return;
  await document.fonts.ready;
  const blob = await paintSummary({ title, scenario, timestamp, url, stories: headlines.slice(0, 2) });
  if (!blob || !dialog.open || request !== renderNumber) return;
  file = new File([blob], 'the-crypto-race.png', { type: blob.type });
  imageUrl = URL.createObjectURL(file);
  image.alt = (scenario?.kind === 'quantum' || scenario?.kind === 'conventional' || scenario?.kind === 'measured' ? 'Shareable race chart: ' : 'Shareable race summary: ') +
    'AI vs. ' + label + (scenario ? ', ' + scenario.label : '');
  image.src = download.href = imageUrl;
  download.hidden = image.hidden = false;
}

byId('share-race').addEventListener('click', () => void openShare(false));
byId('share-project').addEventListener('click', () => void openShare(true));
native.addEventListener('click', async () => {
  const data = { text: post.value };
  if (file && navigator.canShare?.({ files: [file] })) data.files = [file];
  try { await navigator.share(data); }
  catch (error) { if (error.name !== 'AbortError') output.textContent = 'Use the download and copy buttons to share manually.'; }
});
byId('copy-post').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(post.value);
    output.textContent = 'Post copied.';
  } catch {
    post.select();
    output.textContent = 'Copy the selected text using your device.';
  }
});

function clearImage() {
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  image.removeAttribute('src');
  download.removeAttribute('href');
  file = undefined;
  imageUrl = undefined;
}

dialog.addEventListener('close', () => { if (!dialog.open) clearImage(); });
byId('close-share').addEventListener('click', () => dialog.close());
