import { calendarYear } from '../config/scenario.mjs';
import { lenses } from '../config/application.mjs';
import { drawRace } from './chart.mjs';
import { shareScenario } from './race-controls.mjs';
import { byId, link } from './dom.mjs';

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

function paintSummary(title, scenario) {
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
  if (scenario) {
    const hasHeadlines = Boolean(headlines.length);
    const height = hasHeadlines ? 379 : 437;
    const chart = document.createElement('canvas');
    context.fillStyle = color('--surface');
    context.beginPath();
    context.roundRect(48, 105, 1104, height + 61, 23);
    context.fill();
    write(scenario.badge, 69, 148, 23, '--muted', 306);
    write('●  Quantum computing', 400, 148, 25, '--capability', 285);
    write('– –  Estimated attack threshold', 699, 148, 25, '--threshold', 420);
    drawRace(chart, scenario, { width: 1072, height, palette });
    context.drawImage(chart, 64, 158);
    context.save();
    context.translate(67, 158 + height / 2);
    context.rotate(-Math.PI / 2);
    context.textAlign = 'center';
    write(scenario.units, 0, 0, 16, '--muted');
    context.restore();
    if (hasHeadlines) {
      headlines.slice(0, 2).forEach((item, index) => {
        write('•', 56, 577 + index * 33, 25, '--brand');
        write(item.title, 82, 577 + index * 33, 25);
      });
    }
  }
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
  byId('share-title').textContent = general ? 'Share Project' : 'Share the Current Race';
  post.value = general
    ? 'The Crypto Race tracks AI, quantum computing and blockchain security. Explore the evidence and run your own scenario.\n' + url
    : [title, scenario ? scenario.label + (scenario.crossing
      ? ' · The lines meet around ' + calendarYear(scenario.origin, scenario.crossing.year) + ' in this model.'
      : ' · The lines stay apart in this time window.') : 'Explore the latest research.',
      release?.mode === 'live' && release.publishedAt ? 'Data snapshot: ' + release.publishedAt.slice(0, 10) : '',
      ...headlines.slice(0, 2).map(item => item.title), url].filter(Boolean).join('\n');
  const encode = encodeURIComponent;
  const platform = (href, name) => {
    const anchor = link(href, name);
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    return anchor;
  };
  const shortPost = general ? post.value : [title, headlines[0]?.title, url].filter(Boolean).join('\n');
  byId('share-platforms').replaceChildren(
    platform('https://x.com/intent/tweet?text=' + encode(shortPost), 'X'),
    platform('https://www.linkedin.com/sharing/share-offsite/?url=' + encode(url), 'LinkedIn'),
    platform('https://www.reddit.com/submit?url=' + encode(url) + '&title=' + encode(general ? 'The Crypto Race' : title), 'Reddit'),
  );
  native.hidden = !navigator.share;
  dialog.showModal();
  if (general) return;
  if (!scenario) {
    output.textContent = 'A scenario chart will be available once research data loads.';
    return;
  }
  await document.fonts.ready;
  const blob = await paintSummary(title, scenario);
  if (!blob || !dialog.open || request !== renderNumber) return;
  file = new File([blob], 'the-crypto-race.png', { type: blob.type });
  imageUrl = URL.createObjectURL(file);
  image.alt = 'Shareable race chart: AI vs. ' + label + ', ' + scenario.label;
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
