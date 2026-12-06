import { lenses } from '../config/application.mjs';
import { defaults, scenarioDefaults, simulate } from '../config/scenario.mjs';
import { drawRace } from './chart.mjs';
import { byId, el, fmt } from './dom.mjs';

const modeButtons = [byId('observed'), byId('future')];
const canvas = byId('race-canvas');
const network = byId('network');
const pointInput = byId('chart-point');
const growth = byId('quick-growth');
const reduction = byId('quick-reduction');
const ranges = [...document.querySelectorAll('[data-range]')];
const presets = [...document.querySelectorAll('[data-pace]')];
const month = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
const date = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

let release;
let view = 'observed';
let limit = 12;
let inspected = null;
let geometry;
let chartModel;

const updatePress = (buttons, selected) => buttons.forEach(button => button.setAttribute('aria-pressed', String(button === selected)));

function pathFor(samples) {
  return samples.map((point, index) => ({ ...point, year: (index - samples.length + 1) * 30 / 365, label: month.format(new Date(point.date)) }));
}

export function currentScenario(networkId = network.value) {
  const sample = release?.mode === 'fixture' ? release.demo?.series[networkId]?.at(-1) : null;
  return {
    ...scenarioDefaults(),
    ...(sample ? { initial: sample.capability, requirement: sample.threshold } : {}),
    growth: 1 + Number(growth.value) / 100,
    reduction: Number(reduction.value),
  };
}

export function repaintRace() {
  if (chartModel) geometry = drawRace(canvas, chartModel);
}

function paintReadout(point, historical) {
  byId('readout-date').textContent = historical ? date.format(new Date(point.date)) :
    point.year === 0 ? 'Starting values' : 'Year ' + point.year.toFixed(1);
  byId('readout-capability').textContent = fmt.format(Math.round(point.capability));
  byId('readout-threshold').textContent = fmt.format(Math.round(point.threshold));
  pointInput.setAttribute('aria-valuetext', byId('readout-date').textContent + ', capability ' +
    Math.round(point.capability) + ', requirement ' + Math.round(point.threshold));
}

function inspect(index) {
  const points = geometry?.points;
  if (!points?.length) return;
  inspected = Math.min(points.length - 1, Math.max(0, index));
  pointInput.value = inspected;
  for (const button of byId('milestones').children) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.index) === inspected));
  }
  chartModel.selected = points[inspected];
  paintReadout(points[inspected], view === 'observed');
  repaintRace();
}

function render() {
  const id = network.value;
  const historical = view === 'observed';
  const demo = release?.mode === 'fixture' ? release.demo : null;
  const allSamples = demo?.series[id] ?? [];
  const selectedSamples = allSamples.slice(-limit);
  const past = pathFor(historical ? selectedSamples : allSamples);
  const scenario = currentScenario();
  const modeled = simulate(scenario);
  const projection = historical ? [] : modeled.samples;
  const envelope = historical ? [] : [defaults.presets.gradual, defaults.presets.rapid]
    .map(assumption => simulate({ ...scenario, growth: assumption }).samples);
  const crossing = !historical && modeled.crossing !== null
    ? { year: modeled.crossing, capability: scenario.initial * scenario.growth ** modeled.crossing } : null;
  const available = past.length > 0 || projection.length > 0;
  const points = historical ? past : projection;
  const point = points[inspected ?? (historical ? points.length - 1 : 0)] ?? points.at(-1);
  const visits = historical && demo ? demo.milestones.flatMap(mark => {
    const index = mark.index - (allSamples.length - selectedSamples.length);
    return index < 0 ? [] : [{ ...mark, index }];
  }) : [];
  chartModel = { past, projection, envelope, selected: point, crossing, milestones: visits.map(mark => past[mark.index]) };
  geometry = null;

  updatePress(modeButtons, modeButtons[historical ? 0 : 1]);
  updatePress(ranges, ranges.find(button => Number(button.dataset.range) === limit));
  updatePress(presets, presets.find(button => Math.round((defaults.presets[button.dataset.pace] - 1) * 100) === Number(growth.value)));
  byId('range-group').hidden = !historical || !demo;
  byId('preset-group').hidden = historical;
  byId('empty-chart').hidden = available;
  for (const element of [canvas, byId('chart-key'), byId('scrubber'), byId('chart-readout')]) element.hidden = !available;
  byId('chart-key').classList.toggle('projected', !historical);
  byId('chart-text').textContent = historical
    ? demo ? 'Observed history · simulated resource units' : 'Observed history · compatible logical qubits'
    : 'Hypothetical projection · normalized resources (log scale)';
  byId('mechanism').textContent = lenses[id].mechanism;
  byId('coin').textContent = id === 'bitcoin' ? '₿' : '◆';
  byId('verdict-kicker').textContent = historical ? demo ? 'SIMULATED VERDICT' : 'PUBLIC EVIDENCE VERDICT' : 'SCENARIO RESULT';
  const latest = allSamples.at(-1);
  const ratio = latest ? latest.capability / latest.threshold : null;
  byId('verdict-title').textContent = historical ? demo && latest ? 'Defenses ahead' : release?.comparison[id]?.status ?? 'Insufficient evidence'
    : crossing ? '+' + crossing.year.toFixed(1) + ' years' : 'No crossover';
  byId('compact-verdict').textContent = (historical && demo ? 'Demo · ' : historical ? 'Evidence · ' : 'Scenario · ') + byId('verdict-title').textContent;
  byId('explanation').textContent = historical ? demo && latest ? Math.round(ratio * 100) + '% of the sample resource requirement met.'
    : 'A matched workload, reliability and runtime are required to compare both lines.'
    : crossing ? 'Modeled resource crossover within the scenario.' : 'The resource threshold stays out of reach across ' + scenario.horizon + ' years.';
  const latestEvidence = (release?.evidence ?? []).filter(item => item.networks.includes(id) && item.date)
    .map(item => item.date).sort().at(-1);
  byId('evidence-date').textContent = historical && !demo && latestEvidence ? 'Latest dated evidence · ' + latestEvidence : '';
  byId('growth-output').textContent = growth.value + '%';
  byId('reduction-output').textContent = '×' + reduction.value;
  byId('quick-result').textContent = modeled.crossing === null ? 'Beyond ' + scenario.horizon + ' years' : modeled.crossing.toFixed(1) + ' years';

  const markerList = byId('milestones');
  markerList.hidden = !historical || !demo;
  markerList.replaceChildren(...visits.map(mark => {
    const button = el('button', mark.label, 'marker');
    button.type = 'button';
    button.dataset.index = String(mark.index);
    button.setAttribute('aria-pressed', String(inspected === mark.index));
    button.addEventListener('click', () => inspect(mark.index));
    return button;
  }));
  if (point) {
    pointInput.max = String(points.length - 1);
    pointInput.value = points.indexOf(point);
    pointInput.disabled = points.length < 2;
    paintReadout(point, historical);
  }
  repaintRace();
}

export function updateRace(nextRelease) {
  release = nextRelease;
  render();
}

function resetInspection() {
  inspected = null;
}

function setView(next) {
  view = next;
  resetInspection();
  render();
}

modeButtons[0].addEventListener('click', () => setView('observed'));
for (const id of ['future', 'show-future', 'quick-chart']) {
  byId(id).addEventListener('click', () => {
    setView('future');
    if (id === 'quick-chart') {
      byId('future').focus({ preventScroll: true });
      byId('future').scrollIntoView({ block: 'center' });
    }
  });
}
network.addEventListener('change', () => { resetInspection(); render(); });
ranges.forEach(button => button.addEventListener('click', () => { limit = Number(button.dataset.range); resetInspection(); render(); }));
presets.forEach(button => button.addEventListener('click', () => {
  growth.value = Math.round((defaults.presets[button.dataset.pace] - 1) * 100);
  setView('future');
}));
for (const input of [growth, reduction]) input.addEventListener('input', () => { resetInspection(); render(); });
pointInput.addEventListener('input', () => inspect(Number(pointInput.value)));
canvas.addEventListener('pointermove', event => {
  if (event.pointerType === 'mouse') inspectPointer(event);
});
canvas.addEventListener('pointerdown', inspectPointer);
function inspectPointer(event) {
  if (!geometry) return;
  const { x, points } = geometry;
  const offset = event.clientX - canvas.getBoundingClientRect().left;
  let closest = 0;
  points.forEach((point, index) => {
    if (Math.abs(x(point.year) - offset) < Math.abs(x(points[closest].year) - offset)) closest = index;
  });
  if (closest !== inspected) inspect(closest);
}
new ResizeObserver(repaintRace).observe(canvas);
