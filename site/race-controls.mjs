import { classicalYears, roadmapGrowth } from '../config/science.mjs';
import { defenseRoadmap } from './defense-roadmap.mjs';
import { lenses } from '../config/application.mjs';
import { defenses, evidence } from '../config/evidence.mjs';
import { calendarDate, calendarYear, defensePlans, horizons, improvementPeriod, scenarioDefaults,
  simulate, simulateMigration, technologyScenarios, yearOffset, yearStartOffset } from '../config/scenario.mjs';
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
const defenseSelect = byId('defense-plan');
const settingsPanel = byId('custom-scenario');
const controls = Object.fromEntries(['growth', 'reduction', 'activation', 'migration', 'initial', 'requirement', 'horizon']
  .map(name => [name, byId('quick-' + name)]));
const ranges = [...document.querySelectorAll('[data-range]')];
const month = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });
const forecastFormat = new Intl.DateTimeFormat('en', { year: 'numeric', month: 'short', timeZone: 'UTC' });

let release;
let view = 'observed';
let receivedSnapshot = false;
let limit = 12;
let inspected = null;
let geometry;
let chartModel;
let adoptionModel;
let technology = 'quantum';
let defense = 'timely';
let origin = Date.now();
let customBaseline = false;

const percent = fraction => Math.round(fraction * 100) + '%';
const years = value => Number(value).toLocaleString('en', { maximumFractionDigits: 1 }) + ' yr';
const yearLabel = offset => String(calendarYear(origin, offset));
const pointLabel = point => point.date ? dateFormat.format(new Date(point.date)) : forecastFormat.format(calendarDate(origin, point.year));

function recorded() {
  return release?.mode === 'fixture' ? release.demo?.series[network.value] ?? [] : [];
}

function pathFor(samples) {
  return samples.map(point => ({ ...point, year: yearOffset(point.date, origin), label: month.format(new Date(point.date)) }));
}

const publishedScience = () => release?.mode === 'live' ? release.science?.[network.value] : null;
const operations = byId('classical-operations');
const efficiency = byId('classical-efficiency');

function setBaseline() {
  const sample = recorded().at(-1);
  const science = publishedScience();
  controls.initial.value = sample?.capability ?? science?.roadmap.start.qubits ?? '';
  controls.requirement.value = sample?.threshold ?? science?.study.options[0].qubits ?? '';
  customBaseline = false;
}

function technologyGrowth(preset) {
  const roadmap = publishedScience()?.roadmap;
  return preset.quantum && roadmap ? 100 * (roadmap.annualGrowth ?? roadmapGrowth(roadmap)) + (preset.extraGrowth ?? 0) : preset.growth ?? 0;
}

function setTechnology(id) {
  technology = id;
  const values = technologyScenarios[id];
  controls.growth.value = technologyGrowth(values);
  controls.reduction.value = values.reduction ?? 1;
  setBaseline();
}

function setDefense(id) {
  defense = id;
  defenseSelect.value = id;
  if (id === 'custom') return;
  const plan = defensePlans[id];
  controls.activation.value = plan.activation ?? 0;
  controls.migration.value = plan.migration;
}

function readControls() {
  const values = Object.fromEntries(Object.entries(controls).map(([name, input]) => [name, Number(input.value)]));
  return { ...values, growth: 1 + values.growth / 100, activation: defense === 'none' ? null : values.activation };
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
  byId('adoption-meter').value = Math.round(adoption * 100);
  byId('adoption-value').textContent = percent(adoption);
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
    paintAdoption(point.adoption, 'Migrated by ' + yearLabel(point.year));
    adoptionModel.selected = point.year;
    adoptionModel.adoption = point.adoption;
  }
  repaintRace();
}

function overview() {
  const container = byId('network-overview');
  const comparison = el('div', undefined, 'overview-lenses');
  const sources = release?.evidence ?? evidence;
  for (const [id, lens] of Object.entries(lenses)) {
    const row = el('article');
    const heading = el('header', undefined, 'overview-heading');
    const coin = el('span', lens.icon, 'coin');
    coin.setAttribute('aria-hidden', 'true');
    coin.dataset.network = id;
    const title = el('div');
    title.append(el('h4', lens.name), el('p', lens.mechanism));
    heading.append(coin, title, el('span', release?.comparison[id]?.status ?? 'Insufficient evidence', 'tag'));
    row.append(heading);
    const roadmap = (release?.defenses ?? defenses).filter(item => item.network === id);
    const milestones = el('div', undefined, 'overview-stages');
    for (const item of roadmap) {
      const milestone = el('div');
      const label = el('p');
      label.append(el('strong', item.title), el('span', item.stage, 'stage'));
      milestone.append(label, defenseRoadmap(item.stage));
      milestones.append(milestone);
    }
    const details = el('details', undefined, 'inline-details');
    details.append(el('summary', 'Scope and sources'), el('p', lens.scope), el('p', lens.explanation));
    for (const item of roadmap) {
      const source = sources.find(entry => entry.id === item.evidenceId);
      if (source) details.append(link(source.url, source.title + ' ↗'));
    }
    const explore = el('button', 'Explore ' + lens.name, 'button-link');
    explore.type = 'button';
    explore.addEventListener('click', () => {
      network.value = id;
      network.dispatchEvent(new Event('change'));
      setView('future');
      future.focus();
    });
    row.append(milestones, details, explore);
    comparison.append(row);
  }
  container.replaceChildren(el('h3', 'Security across blockchains'), comparison);
}

function forecastEvents(scenario, rollout, crossing, isQuantum, references) {
  const ibm = references.find(item => item.id === 'ibm-roadmap') ?? evidence.find(item => item.id === 'ibm-roadmap');
  const roadmap = isQuantum ? ibm.milestones.filter(mark => mark.year >= calendarYear(origin, 0)).map(mark => ({
    year: Math.max(0, yearStartOffset(mark.year, origin)),
    label: mark.label, kind: 'roadmap', url: ibm.url, date: mark.year,
  })) : [];
  const milestones = [
    ...roadmap,
    { year: isQuantum && recorded().length ? 0 : null, label: 'Latest simulated sample', kind: 'sample' },
    { year: rollout.activation, label: 'Protection activation', kind: 'protection' },
    { year: rollout.completion, label: 'Migration completion', kind: 'protection' },
    { year: crossing?.year ?? null, label: 'Resource crossover', kind: 'crossover' },
  ].filter(event => event.year !== null && event.year >= 0 && event.year <= scenario.horizon)
    .sort((a, b) => a.year - b.year);
  byId('forecast-events').replaceChildren(...milestones.map(event => {
    const label = (event.date ?? yearLabel(event.year)) + ' · ' + event.label;
    const chip = event.url ? link(event.url, label + ' ↗') : el('span', label);
    chip.className = 'event-chip ' + event.kind;
    return chip;
  }));
  byId('forecast-events').hidden = !milestones.length;
  return milestones;
}

function crossoverPoint(model, scenario) {
  return model?.crossing == null ? null : { year: model.crossing, capability: scenario.initial * scenario.growth ** model.crossing };
}

export function shareScenario() {
  if (view === 'future' && chartModel?.projection.length) {
    const { origin, projection, envelope, crossing } = chartModel;
    const preset = technologyScenarios[technology];
    const isDemo = release?.mode === 'fixture';
    const custom = customBaseline || Number(controls.growth.value) !== technologyGrowth(preset) ||
      Number(controls.reduction.value) !== preset.reduction;
    const badge = isDemo ? 'Demo scenario' : custom ? 'Custom scenario'
      : technology === 'accelerated' ? 'Accelerated scenario' : 'Roadmap scenario';
    return { origin, projection, envelope, crossing, badge, units: isDemo ? 'Demo units' : 'Error-corrected qubits',
      label: isDemo || custom ? badge : preset.label };
  }
  const science = release?.science?.[network.value === 'overview' ? 'bitcoin' : network.value];
  if (!science) return null;
  const scenario = { ...scenarioDefaults(), initial: science.roadmap.start.qubits, requirement: science.study.options[0].qubits,
    growth: 1 + (science.roadmap.annualGrowth ?? roadmapGrowth(science.roadmap)) };
  const model = simulate(scenario);
  if (!model) return null;
  return {
    origin: Date.UTC(science.roadmap.start.year, 0, 1), projection: model.samples,
    crossing: crossoverPoint(model, scenario), units: 'Error-corrected qubits', label: technologyScenarios.quantum.label, badge: 'Roadmap scenario',
  };
}

function render() {
  const id = network.value;
  const overviewActive = id === 'overview';
  const historical = view === 'observed';
  const tech = technologyScenarios[technology];
  const demo = release?.mode === 'fixture' ? release.demo : null;
  const references = release?.evidence ?? evidence;
  const allSamples = recorded();
  const selectedSamples = allSamples.slice(-limit);
  const past = pathFor(historical ? selectedSamples : allSamples);
  const scenario = readControls();
  const rollout = simulateMigration(scenario);
  const model = tech.quantum && controls.initial.validity.valid && controls.requirement.validity.valid ? simulate(scenario) : null;
  const projection = historical || overviewActive ? [] : model?.samples ?? [];
  const envelope = projection.length ? Object.values(technologyScenarios).filter(value => value.quantum)
    .map(value => simulate({ ...scenario, growth: 1 + technologyGrowth(value) / 100, reduction: value.reduction }).samples) : [];
  const hasCrossing = model?.crossing != null;
  const crossing = historical ? null : crossoverPoint(model, scenario);
  const points = overviewActive ? [] : historical ? past : projection;
  const point = points[inspected ?? (historical ? points.length - 1 : 0)] ?? points.at(-1);
  const visits = historical && demo ? demo.milestones.flatMap(mark => {
    const index = mark.index - (allSamples.length - selectedSamples.length);
    return index < 0 || !past[index] ? [] : [{ ...mark, index }];
  }) : [];
  const science = publishedScience();
  const estimates = byId('published-resources');
  estimates.hidden = !(historical && science && !overviewActive);
  if (!estimates.hidden) {
    const largest = Math.max(...science.study.options.map(option => option.qubits));
    estimates.replaceChildren(el('strong', 'Research estimates'), el('p', 'What might it take to break these signatures?'));
    for (const { qubits, toffoli } of science.study.options) {
      const row = el('div', undefined, 'resource-bar');
      const label = fmt.format(qubits) + ' error-corrected qubits · ' + fmt.format(toffoli) + ' specialized quantum steps';
      const bar = el('meter');
      bar.max = largest; bar.value = qubits; bar.setAttribute('aria-label', label);
      row.append(el('span', label), bar);
      estimates.append(row);
    }
    estimates.append(link(science.study.source.url, 'Original study · ' + science.study.source.date + ' ↗'));
    const hardware = science.hardwareObservation;
    if (hardware) {
      estimates.append(el('p', 'Hardware demonstration · ' + hardware.qubits + ' error-corrected qubits in ' +
        hardware.workload.toLowerCase() + ' · ' + hardware.architecture + '.'),
      link(hardware.source.url, 'Experiment · ' + hardware.source.date + ' ↗'));
    }
    if (science.study.extractedOn) estimates.append(el('small', 'Source text collected and matched ' + science.study.extractedOn));
  }
  const events = historical || overviewActive ? [] : forecastEvents(scenario, rollout, crossing, tech.quantum, references);
  if (historical || overviewActive) byId('forecast-events').hidden = true;
  chartModel = { origin, past: points.length ? past : [], projection, envelope, selected: point, crossing, events,
    milestones: visits.map(mark => past[mark.index]), tooltip: inspected != null };
  geometry = null;

  byId('race-body').classList.toggle('overview-mode', overviewActive);
  byId('network-overview').hidden = !overviewActive;
  byId('explore').hidden = overviewActive;
  byId('compact-verdict').hidden = overviewActive;
  byId('future-settings').hidden = historical;
  byId('signature-chart').hidden = overviewActive;
  byId('chart-mode').hidden = overviewActive;
  byId('technologies').hidden = overviewActive;
  byId('scenario-tools').hidden = overviewActive;
  byId('observed').disabled = byId('future').disabled = overviewActive;
  if (overviewActive) overview();
  observed.setAttribute('aria-pressed', String(!overviewActive && historical));
  future.setAttribute('aria-pressed', String(!overviewActive && !historical));
  for (const button of ranges) button.setAttribute('aria-pressed', String(Number(button.dataset.range) === limit));
  for (const button of byId('preset-group').children) button.setAttribute('aria-pressed', String(button.dataset.technology === technology));
  byId('range-group').hidden = !historical || !demo;
  byId('empty-chart').hidden = points.length > 0 || !estimates.hidden || (!historical && !tech.quantum && technology === 'classical');
  byId('empty-chart').querySelector('strong').textContent = historical ? 'Comparable measurements unavailable' :
    tech.quantum ? 'Enter values within the allowed ranges' : tech.label;
  byId('empty-chart').querySelector('p').textContent = historical ? 'Explore a hypothetical scenario or inspect the published research below.' :
    tech.quantum ? 'Check the starting capability and resource requirement.' : tech.outcome;
  byId('show-future').hidden = !historical;
  for (const element of [canvas, byId('chart-key'), byId('scrubber')]) element.hidden = !points.length;
  compactCanvas.hidden = !projection.length;
  byId('envelope-key').hidden = historical;
  byId('chart-key').classList.toggle('projected', !historical);
  byId('chart-text').textContent = historical
    ? demo ? 'Simulated history · illustrative resource units' : 'Scientific record · published estimates and evidence gaps'
    : tech.quantum ? 'Hypothetical projection · ' + (demo ? 'illustrative units' : 'logical qubits') + ' · log scale' : 'Qualitative assessment · no shared resource scale';
  byId('resource-title').textContent = historical ? 'What would it take?' : tech.quantum ? 'Quantum computing vs. the attack threshold' : 'What the evidence supports';
  byId('mechanism').textContent = lenses[id]?.mechanism ?? Object.values(lenses).map(lens => lens.name).join(' and ');
  byId('coin').textContent = lenses[id]?.icon ?? '◎';
  byId('coin').dataset.network = id;

  const latest = allSamples.at(-1);
  const verdict = overviewActive ? 'Different paths to protection' : demo && latest ? 'Defenses ahead' : release?.comparison[id]?.status ?? 'Insufficient evidence';
  byId('verdict-kicker').textContent = demo && !overviewActive ? 'Simulated assessment' : 'Public evidence';
  byId('verdict-title').textContent = verdict;
  byId('explanation').textContent = overviewActive ? 'Compare the two networks by signature mechanism and documented defense stage.' :
    demo && latest ? percent(latest.capability / latest.threshold) + ' of the simulated resource requirement met.' :
    'Available studies lack matched evidence on workload, reliability and runtime.';
  const cite = references.filter(item => (overviewActive || item.networks.includes(id)) && item.date)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  byId('evidence-date').replaceChildren(...(cite ? ['Latest cited evidence · ', link(cite.url, cite.date + ' ↗')] : []));
  const scenarioSource = references.find(item => item.id === tech.evidenceId) ?? evidence.find(item => item.id === tech.evidenceId);
  byId('technology-summary').replaceChildren(tech.comparison + ' ', link(scenarioSource.url, scenarioSource.organization + ' ↗'));
  byId('quantum-controls').hidden = byId('advanced').hidden = !tech.quantum;
  byId('activation-control').hidden = byId('migration-control').hidden = scenario.activation === null;
  byId('ai-hint').textContent = 'The efficiency factor is the modeled reduction in attack resources after ' + improvementPeriod + ' years.';

  const outcome = !tech.quantum ? 'No modeled date' : !model ? 'Check assumptions' :
    hasCrossing ? yearLabel(model.crossing) + ' · about ' + years(model.crossing) : 'Beyond ' + yearLabel(scenario.horizon);
  const classical = !historical && !overviewActive && !tech.quantum;
  byId('classical-result').hidden = !classical || technology === 'ai';
  const duration = operations.validity.valid && efficiency.validity.valid ? classicalYears(Number(operations.value), Number(efficiency.value)) : null;
  byId('classical-duration').textContent = duration === null ? 'Enter positive assumptions' : duration.toExponential(2) + ' years';
  byId('calculation-details').hidden = overviewActive;
  const detail = historical
    ? demo ? 'Each point is a local fixture. The percentage is 100 × capability ÷ requirement.'
      : 'Two designs trade off qubits and steps. The steps are one specific operation, called a Toffoli gate. A lab test would need to run the full workload reliably to compare with these estimates.'
    : !tech.quantum
      ? 'T = 2¹²⁸ ÷ (C × E) ÷ seconds per year. C is useful curve operations per second and E is a hypothetical speedup. Generic square-root attacks motivate the 128-bit work factor.'
      : 'Q(t) = Q₀ × (1 + g)ᵗ. A(t) = A₀ ÷ F^(t/15). Inputs: ' + scenario.initial + ' starting, ' + scenario.requirement + ' required, ' +
        Math.round((scenario.growth - 1) * 1000) / 10 + '% yearly growth, and ×' + scenario.reduction +
        ' requirement reduction over 15 years. Migration: clamp((t − activation) ÷ duration, 0, 1), with ' +
        (scenario.activation === null ? 'no effective activation' : 'activation in year ' + scenario.activation + ' and ' + scenario.migration + ' years to migrate') +
        '. A crossover compares qubits alone.' + (science?.roadmap.extractedOn ? ' The first IBM target was matched against collected source text on ' +
          science.roadmap.extractedOn + '.' : '');
  byId('calculation-text').textContent = detail;
  byId('calculation-sources').replaceChildren(...(science ? [
    link(science.study.source.url, 'Circuit estimate ↗'),
    link(science.roadmap.source.url, 'IBM roadmap ↗'),
    link(evidence.find(item => item.id === 'nist-classical').url, 'NIST guidance ↗'),
  ] : []));
  byId('scenario-result').hidden = historical || overviewActive;
  byId('outcome-label').textContent = tech.quantum ? 'When the lines meet' : 'Signature attack outlook';
  byId('quick-result').textContent = outcome;
  byId('scenario-explanation').textContent = !tech.quantum ? tech.outcome : !model ? 'Use the allowed ranges under Advanced assumptions.' :
    hasCrossing ? 'In this model, quantum computers reach the estimated size needed. A real machine would still have to run the whole attack reliably.'
    : 'In this model, the lines stay apart within the selected years.';
  byId('compact-assessment').textContent = historical || overviewActive ? verdict : 'Hypothetical outlook';
  byId('compact-outcome').textContent = historical || overviewActive ? '' : outcome;
  byId('growth-output').textContent = '+' + (Math.round(Number(controls.growth.value) * 10) / 10) + '% / yr';
  byId('reduction-output').textContent = '×' + controls.reduction.value;
  byId('activation-output').textContent = scenario.activation === null ? 'No upgrade' : yearLabel(scenario.activation);
  byId('migration-output').textContent = years(controls.migration.value);
  const inspection = inspected != null && !historical && point;
  const selected = inspection ? point.year : model?.crossing ?? scenario.horizon;
  const adoption = rollout.at(selected);
  paintAdoption(adoption, inspection ? 'Migrated by ' + yearLabel(selected) :
    hasCrossing ? 'Migrated at crossover' : 'Migrated by ' + yearLabel(selected));
  adoptionCanvas.hidden = historical || overviewActive;
  adoptionModel = { scenario, origin, selected, adoption, finalShare: rollout.adoptionAtEnd };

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
    pointDate.replaceChildren(...points.map((entry, index) => option(index, !historical && index === 0 ? pointLabel(entry) + ' · start' : pointLabel(entry))));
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

function resetOrigin() {
  const science = publishedScience();
  origin = science ? Date.UTC(science.roadmap.start.year, 0, 1) : Date.parse(recorded().at(-1)?.date ?? release?.slot) || Date.now();
}

export function updateRace(nextRelease) {
  release = nextRelease;
  if (release && !receivedSnapshot) {
    receivedSnapshot = true;
    if (publishedScience()) view = 'future';
  }
  resetOrigin();
  if (!customBaseline) {
    if (publishedScience()) controls.growth.value = technologyGrowth(technologyScenarios[technology]);
    setBaseline();
  }
  render();
}

function option(value, label) {
  const entry = el('option', label);
  entry.value = value;
  return entry;
}

for (const [id, preset] of Object.entries(technologyScenarios)) {
  const button = el('button', preset.label);
  button.type = 'button';
  button.dataset.technology = id;
  button.addEventListener('click', () => { setTechnology(id); setView('future'); });
  byId('preset-group').append(button);
}
for (const [id, plan] of Object.entries(defensePlans)) defenseSelect.append(option(id, plan.label));
defenseSelect.append(option('custom', 'Custom dates'));
for (const horizon of horizons) controls.horizon.append(option(horizon, horizon + ' years'));

observed.addEventListener('click', () => { settingsPanel.open = false; setView('observed'); });
for (const id of ['future', 'show-future']) byId(id).addEventListener('click', () => setView('future'));
network.addEventListener('change', () => {
  resetOrigin();
  setBaseline();
  setView(network.value === 'overview' ? 'observed' : view, true);
});
for (const button of ranges) button.addEventListener('click', () => { limit = Number(button.dataset.range); setView('observed'); });
defenseSelect.addEventListener('change', () => {
  const selected = defenseSelect.value;
  if (selected === 'custom' && defense === 'none') setDefense('timely');
  setDefense(selected);
  if (selected === 'custom') settingsPanel.open = true;
  setView('future');
});
settingsPanel.addEventListener('toggle', () => { if (settingsPanel.open && view === 'observed') setView('future'); });
byId('reset-scenario').addEventListener('click', () => {
  setTechnology(technology);
  setDefense(defense === 'custom' ? 'timely' : defense);
  controls.horizon.value = scenarioDefaults().horizon;
  setView('future');
});
for (const [name, input] of Object.entries(controls)) input.addEventListener('input', () => {
  if (name === 'activation' || name === 'migration') setDefense('custom');
  if (name === 'initial' || name === 'requirement') customBaseline = true;
  setView('future');
});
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
for (const input of [operations, efficiency]) input.addEventListener('input', render);
resize.observe(canvas);
resize.observe(compactCanvas);
resize.observe(adoptionCanvas);
controls.horizon.value = scenarioDefaults().horizon;
setTechnology(technology);
setDefense(defense);
