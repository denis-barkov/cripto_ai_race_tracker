import { lenses } from '../config/application.mjs';
import { evidence } from '../config/evidence.mjs';
import { defaults, scenarioDefaults, simulate } from '../config/scenario.mjs';
import { drawAdoption, drawRace } from './chart.mjs';
import { byId, el, fmt, link } from './dom.mjs';

const observed = byId('observed');
const future = byId('future');
const canvas = byId('race-canvas');
const compactCanvas = byId('compact-chart');
const adoptionCanvas = byId('adoption-chart');
const network = byId('network');
const pointInput = byId('chart-point');
const pointDate = byId('chart-date');
const controls = Object.fromEntries(['growth', 'reduction', 'activation', 'migration', 'initial', 'requirement', 'horizon']
  .map(name => [name, byId('quick-' + name)]));
const ranges = [...document.querySelectorAll('[data-range]')];
const presets = [...document.querySelectorAll('[data-pace]')];
const month = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });
const yearMs = 365.25 * 86_400_000;

let release;
let view = 'observed';
let limit = 12;
let inspected = null;
let geometry;
let chartModel;
let adoptionModel;
let preset = 'reference';

const percent = fraction => Math.round(fraction * 100) + '%';
const years = value => value.toLocaleString('en', { maximumFractionDigits: 1 }) + ' yr';
const pointLabel = point => point.date ? dateFormat.format(new Date(point.date)) : point.year === 0 ? 'Starting values' : 'Year ' + point.year.toFixed(1);

function recorded() {
  return release?.mode === 'fixture' ? release.demo?.series[network.value] ?? [] : [];
}

function pathFor(samples) {
  const anchor = Date.parse(samples.at(-1)?.date);
  return samples.map(point => ({ ...point, year: (Date.parse(point.date) - anchor) / yearMs, label: month.format(new Date(point.date)) }));
}

function settingsFor(pace) {
  const sample = recorded().at(-1);
  const scenario = scenarioDefaults();
  if (sample) Object.assign(scenario, { initial: sample.capability, requirement: sample.threshold });
  return { ...scenario, growth: Math.round((defaults.presets[pace] - 1) * 100) };
}

function fill(pace) {
  const values = settingsFor(pace);
  for (const [name, input] of Object.entries(controls)) input.value = values[name];
}

function readControls() {
  if (Object.values(controls).some(input => !input.validity.valid)) return null;
  const values = Object.fromEntries(Object.entries(controls).map(([name, input]) => [name, input.valueAsNumber]));
  return { ...values, growth: 1 + values.growth / 100 };
}

export function repaintRace() {
  if (!chartModel) return;
  geometry = drawRace(canvas, chartModel);
  if (!compactCanvas.hidden) drawRace(compactCanvas, { projection: chartModel.projection, compact: true });
  if (!adoptionCanvas.hidden) drawAdoption(adoptionCanvas, adoptionModel);
}

function paintReadout(point) {
  const date = pointLabel(point);
  byId('readout-date').textContent = date;
  byId('readout-capability').textContent = fmt.format(Math.round(point.capability));
  byId('readout-threshold').textContent = fmt.format(Math.round(point.threshold));
  pointInput.setAttribute('aria-valuetext', date + ', capability ' + Math.round(point.capability) + ', requirement ' + Math.round(point.threshold));
}

function paintAdoption(adoption, label) {
  byId('adoption-label').textContent = label;
  byId('adoption-meter').value = Math.round((adoption ?? 0) * 100);
  byId('adoption-value').textContent = adoption == null ? '—' : percent(adoption);
}

function inspect(index) {
  const points = geometry?.points;
  if (!points?.length) return;
  inspected = Math.min(points.length - 1, Math.max(0, index));
  pointInput.value = inspected;
  pointDate.value = inspected;
  for (const button of byId('milestones').children) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.index) === inspected));
  }
  const point = points[inspected];
  chartModel.selected = point;
  chartModel.tooltip = true;
  paintReadout(point);
  if (view === 'future') {
    paintAdoption(point.adoption, 'Migrated at ' + pointLabel(point).toLowerCase());
    adoptionModel.selected = point.year;
  }
  repaintRace();
}

function render() {
  const id = network.value;
  const historical = view === 'observed';
  const demo = release?.mode === 'fixture' ? release.demo : null;
  const allSamples = recorded();
  const selectedSamples = allSamples.slice(-limit);
  const past = pathFor(historical ? selectedSamples : allSamples);
  const scenario = readControls();
  const model = scenario && simulate(scenario);
  const projection = historical ? [] : model?.samples ?? [];
  const envelope = !historical && model ? [defaults.presets.gradual, defaults.presets.rapid]
    .map(growth => simulate({ ...scenario, growth }).samples) : [];
  const hasCrossing = model && model.crossing !== null;
  const crossing = !historical && hasCrossing
    ? { year: model.crossing, capability: scenario.initial * scenario.growth ** model.crossing } : null;
  const points = historical ? past : projection;
  const point = points[inspected ?? (historical ? points.length - 1 : 0)] ?? points.at(-1);
  const visits = historical && demo ? demo.milestones.flatMap(mark => {
    const index = mark.index - (allSamples.length - selectedSamples.length);
    return index < 0 ? [] : [{ ...mark, index }];
  }) : [];
  chartModel = { past: historical || model ? past : [], projection, envelope, selected: point, crossing,
    milestones: visits.map(mark => past[mark.index]), tooltip: inspected != null };
  geometry = null;

  observed.setAttribute('aria-pressed', String(historical));
  future.setAttribute('aria-pressed', String(!historical));
  for (const button of ranges) button.setAttribute('aria-pressed', String(Number(button.dataset.range) === limit));
  for (const button of presets) button.setAttribute('aria-pressed', String(button.dataset.pace === preset));
  byId('range-group').hidden = !historical || !demo;
  byId('empty-chart').hidden = points.length > 0;
  byId('empty-chart').querySelector('strong').textContent = historical ? 'Comparable measurements unavailable' : 'Enter values within the allowed ranges';
  byId('empty-chart').querySelector('p').hidden = !historical;
  byId('show-future').hidden = !historical;
  for (const element of [canvas, byId('chart-key'), byId('scrubber')]) element.hidden = !points.length;
  byId('envelope-key').hidden = historical;
  compactCanvas.hidden = historical || !projection.length;
  byId('chart-key').classList.toggle('projected', !historical);
  byId('chart-text').textContent = historical
    ? demo ? 'Simulated history · illustrative resource units' : 'Recorded history · compatible logical qubits'
    : 'Hypothetical projection · illustrative units · log scale';
  byId('mechanism').textContent = lenses[id].mechanism;
  byId('coin').textContent = id === 'bitcoin' ? '₿' : '◆';
  byId('coin').dataset.network = id;

  const latest = allSamples.at(-1);
  const verdict = demo && latest ? 'Defenses ahead' : release?.comparison[id]?.status ?? 'Insufficient evidence';
  byId('verdict-kicker').textContent = demo ? 'Simulated assessment' : 'Public evidence';
  byId('verdict-title').textContent = verdict;
  byId('explanation').textContent = demo && latest ? percent(latest.capability / latest.threshold) + ' of the simulated resource requirement met.'
    : 'Available studies lack matched evidence on workload, reliability and runtime.';
  const cite = (release?.evidence ?? evidence).filter(item => item.networks.includes(id) && item.date)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  byId('evidence-date').replaceChildren(...(cite ? ['Latest cited evidence · ', link(cite.url, cite.date + ' ↗')] : []));

  const outcome = !model ? 'Check assumptions' : hasCrossing ? years(model.crossing) : 'Beyond ' + years(scenario.horizon);
  byId('quick-result').textContent = outcome;
  byId('scenario-explanation').textContent = !model ? 'Use the allowed ranges under Advanced assumptions.'
    : hasCrossing ? 'Capability meets one estimated resource requirement. Practical feasibility depends on other constraints.'
    : 'Capability stays below the estimated requirement throughout the scenario.';
  byId('compact-assessment').textContent = historical ? (demo ? 'Simulated · ' : 'Evidence · ') + verdict : 'Hypothetical crossover';
  byId('compact-outcome').textContent = historical ? '' : outcome;
  byId('growth-output').textContent = '+' + controls.growth.value + '% / yr';
  byId('reduction-output').textContent = '×' + controls.reduction.value;
  byId('activation-output').textContent = Number(controls.activation.value) ? 'In ' + years(controls.activation.value) : 'At start';
  byId('migration-output').textContent = years(controls.migration.value);
  const adoption = inspected != null && !historical && point ? point.adoption : hasCrossing ? 1 - model.remaining : model?.adoptionAtEnd;
  const adoptionLabel = inspected != null && !historical && point ? 'Migrated at ' + pointLabel(point).toLowerCase()
    : hasCrossing ? 'Migrated at crossover' : 'Migrated by horizon';
  paintAdoption(adoption, adoptionLabel);
  adoptionCanvas.hidden = historical || !model;
  adoptionModel = model && { scenario, selected: inspected != null && point ? point.year : model.crossing ?? scenario.horizon,
    adoption, finalShare: model.adoptionAtEnd };

  const markerList = byId('milestones');
  markerList.hidden = !visits.length;
  markerList.replaceChildren(...visits.map(mark => {
    const button = el('button', mark.label, 'marker');
    button.type = 'button';
    button.dataset.index = mark.index;
    button.setAttribute('aria-pressed', String(inspected === mark.index));
    button.addEventListener('click', () => inspect(mark.index));
    return button;
  }));
  if (point) {
    pointInput.max = String(points.length - 1);
    pointInput.disabled = points.length < 2;
    byId('point-label').textContent = historical ? 'Inspect date' : 'Inspect year';
    pointDate.replaceChildren(...points.map((entry, index) => {
      const option = el('option', pointLabel(entry));
      option.value = index;
      return option;
    }));
    pointInput.value = pointDate.value = points.indexOf(point);
    paintReadout(point);
  }
  repaintRace();
}

function setView(next, animate = false) {
  const changed = view !== next;
  view = next;
  inspected = null;
  render();
  if (!canvas.hidden && (changed || animate) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    canvas.animate([{ opacity: .55 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
  }
}

export function updateRace(nextRelease) {
  const updateBaseline = !release || preset !== 'custom';
  release = nextRelease;
  if (updateBaseline && preset !== 'custom') fill(preset);
  render();
}

observed.addEventListener('click', () => setView('observed'));
for (const id of ['future', 'show-future']) byId(id).addEventListener('click', () => setView('future'));
network.addEventListener('change', () => {
  const { initial, requirement } = settingsFor('reference');
  controls.initial.value = initial;
  controls.requirement.value = requirement;
  setView(view, true);
});
for (const button of ranges) button.addEventListener('click', () => { limit = Number(button.dataset.range); setView('observed'); });
for (const button of presets) button.addEventListener('click', () => {
  preset = button.dataset.pace;
  if (preset !== 'custom') fill(preset);
  setView('future');
  if (preset === 'custom') controls.growth.focus({ preventScroll: true });
});
byId('reset-scenario').addEventListener('click', () => { preset = 'reference'; fill(preset); setView('future'); });
for (const input of Object.values(controls)) input.addEventListener('input', () => { preset = 'custom'; setView('future'); });
for (const input of [pointInput, pointDate]) input.addEventListener('input', () => inspect(Number(input.value)));
canvas.addEventListener('pointermove', event => { if (event.pointerType === 'mouse') inspectPointer(event); });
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
const resize = new ResizeObserver(repaintRace);
resize.observe(canvas);
resize.observe(compactCanvas);
resize.observe(adoptionCanvas);
fill(preset);
