import { lenses } from '../config/application.mjs';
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

function paintSummary(network, status, url) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200; canvas.height = 630;
  const context = canvas.getContext('2d');
  context.fillStyle = '#090b10';
  context.fillRect(0, 0, 1200, 630);
  const line = (text, y, size, color = '#eff4fb') => {
    context.font = '600 ' + size + 'px system-ui';
    context.fillStyle = color;
    const chars = [...text];
    while (chars.length && context.measureText(chars.join('')).width > 1080) chars.pop();
    context.fillText(chars.length < text.length ? chars.join('').trimEnd() + '…' : text, 62, y);
  };
  const name = lenses[network]?.name ?? 'Blockchain overview';
  const study = release?.science?.[network]?.study;
  line('THE CRYPTO RACE', 76, 25, '#78e3cf');
  line(name + '  /  ' + status, 143, 43);
  line(study ? 'Published circuit estimates · logical qubits and Toffoli gates' : 'Independent security observatory', 198, 24);
  const format = new Intl.NumberFormat('en');
  for (const [index, entry] of (study?.options ?? []).entries()) {
    const y = 246 + index * 55;
    line(format.format(entry.qubits) + ' logical qubits · ' + format.format(entry.toffoli) + ' Toffoli gates', y, 23);
    context.fillStyle = '#78e3cf';
    context.fillRect(62, y + 9, 625 * entry.qubits / Math.max(...study.options.map(option => option.qubits)), 5);
  }
  headlines.forEach((item, index) => line(item.date.slice(0, 10) + ' · ' + item.title, 370 + index * 42, 22));
  line(release?.publishedAt && release.mode === 'live' ? 'Snapshot ' + release.publishedAt.replace('T', ' ').slice(0, 16) + ' UTC' : 'No live snapshot', 522, 20);
  line('Qubit counts alone do not establish practical compromise.', 556, 20);
  line(url, 598, 21, '#78e3cf');
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}

export function updateSharing(publicConfig, current, developments) {
  config = publicConfig;
  release = current;
  headlines = developments;
}

async function openShare(general) {
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  file = undefined;
  imageUrl = undefined;
  download.hidden = image.hidden = true;
  output.textContent = '';
  const url = config.site ?? new URL('/', location.href).href;
  const network = byId('network').value;
  const label = lenses[network]?.name ?? 'Blockchain overview';
  const status = release?.mode === 'live' ? release.comparison[network]?.status ?? 'See each network’s evidence' : 'No live assessment in this view';
  byId('share-title').textContent = general ? 'Share Project' : 'Share the Current Race';
  post.value = general
    ? 'The Crypto Race tracks AI, quantum computing and blockchain security. Explore the evidence and run your own scenario.\n' + url
    : ['The Crypto Race · ' + label, status + '.', ...headlines.slice(0, 2).map(item => item.title), url].join('\n');
  const encode = encodeURIComponent;
  byId('share-platforms').replaceChildren(
    link('https://x.com/intent/tweet?text=' + encode(post.value), 'X'),
    link('https://www.linkedin.com/sharing/share-offsite/?url=' + encode(url), 'LinkedIn'),
    link('https://www.reddit.com/submit?url=' + encode(url) + '&title=' + encode('The Crypto Race · ' + label), 'Reddit'),
  );
  native.hidden = !navigator.share;
  dialog.showModal();
  if (general) return;
  const blob = await paintSummary(network, status, url);
  if (!blob || !dialog.open) return;
  file = new File([blob], 'the-crypto-race.png', { type: blob.type });
  imageUrl = URL.createObjectURL(file);
  image.src = download.href = imageUrl;
  download.hidden = image.hidden = false;
  output.textContent = 'For Instagram, download the image and upload it with the prepared caption.';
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

byId('close-share').addEventListener('click', () => dialog.close());
