import { classicalYears, roadmapGrowth, secondsPerYear } from '../config/science.mjs';
import { defenseName, defenseRoadmap } from './defense-roadmap.mjs';
import { lenses } from '../config/application.mjs';
import { defenses, evidence } from '../config/evidence.mjs';
import { calendarDate, calendarYear, defensePlans, horizons, improvementPeriod, scenarioDefaults,
  simulate, simulateMigration, technologyScenarios, yearOffset, yearStartOffset } from '../config/scenario.mjs';
import { drawAdoption, drawClassical, drawRace } from './chart.mjs';
import { byId, el, fmt, link } from './dom.mjs';

const observed = byId('observed');
const future = byId('future');
const canvas = byId('race-canvas');
const classicalCanvas = byId('classical-chart');
const adoptionCanvas = byId('adoption-chart');
const network = byId('network');
const pointInput = byId('chart-point');
const pointDate = byId('chart-date');
const defenseSelect = byId('defense-plan');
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
let classicalModel;
let activeMilestones = [];
let technology = 'quantum';
let defense = 'timely';
let origin = Date.now();
let customBaseline = false;

const percent = fraction => Math.round(fraction * 100) + '%';
const largeYearUnits = ['thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion',
  'sextillion', 'septillion', 'octillion', 'nonillion'];
function describeDuration(duration) {
  if (duration < 1) {
    const seconds = duration * secondsPerYear;
    const [size, label] = [[86_400, 'days'], [3600, 'hours'], [60, 'minutes'], [1, 'seconds'], [0.001, 'milliseconds']]
      .find(([size]) => seconds >= size) ?? [0.001, 'milliseconds'];
    return fmt.format(seconds / size) + ' ' + label;
  }
  if (duration < 1000) return fmt.format(Math.round(duration)) + ' years';
  const group = Math.min(largeYearUnits.length, Math.floor(Math.log10(duration) / 3));
  return Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(duration / 1000 ** group) +
    ' ' + largeYearUnits[group - 1] + ' years';
}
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
  if (!byId('classical-result').hidden) drawClassical(classicalCanvas, classicalModel);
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
    paintAdoption(point.adoption, 'Using new protection by ' + yearLabel(point.year));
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
    title.append(el('h4', lens.name), el('p', lens.displayTitle));
    heading.append(coin, title);
    row.append(heading);
    const roadmap = (release?.defenses ?? defenses).filter(item => item.network === id);
    const milestones = el('div', undefined, 'overview-stages');
    for (const item of roadmap) {
      const milestone = el('div');
      const label = el('p');
      label.append(el('strong', defenseName(item)), el('span', item.stage, 'stage'));
      milestone.append(label, defenseRoadmap(item.stage));
      milestones.append(milestone);
    }
    const details = el('details', undefined, 'inline-details info-disclosure');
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

function forecastEvents(scenario, rollout, crossing, references) {
  const ibm = references.find(item => item.id === 'ibm-roadmap') ?? evidence.find(item => item.id === 'ibm-roadmap');
  const roadmap = ibm.milestones.filter(mark => mark.year >= calendarYear(origin, 0)).map(mark => ({
    year: Math.max(0, yearStartOffset(mark.year, origin)),
    label: mark.label, kind: 'roadmap', url: ibm.url, date: mark.year,
  }));
  const milestones = [
    ...roadmap,
    { year: recorded().length ? 0 : null, label: 'Latest simulated sample', kind: 'sample' },
    { year: rollout.activation, label: 'New protection starts', kind: 'protection' },
    { year: rollout.completion, label: 'Switch to new protection ends', kind: 'protection' },
    { year: crossing?.year ?? null, label: 'Lines meet in this model', kind: 'crossover' },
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

const researchItems = [
  ['ai-labs-disclosure', 'AI research', 'AI labs report weaknesses in internet cryptography'],
  ['ncsc-ai-pq', 'AI research', 'UK security agency reviews a theoretical AI-assisted finding'],
  ['eth-pq-update', 'Upgrade plan', 'Ethereum proposes changing how accounts sign transactions'],
  ['secp256k1-estimate', 'Attack estimate', 'Google estimates what a future quantum attack would take'],
  ['bip-361', 'Upgrade proposal', 'Bitcoin contributors propose moving away from older signatures'],
  ['bip-360', 'Upgrade proposal', 'Bitcoin contributors propose reducing exposure in some transactions'],
  ['willow-qec', 'Lab result', 'Google shows how extra hardware can make quantum memory more reliable'],
  ['neutral-atom-logical', 'Lab result', 'Researchers run a sampling experiment with 48 working quantum bits'],
];

function timelineFor(networkId, references, aiOnly) {
  return researchItems.flatMap(([id, category, title]) => {
    const record = references.find(item => item.id === id) ?? evidence.find(item => item.id === id);
    return record?.networks.includes(networkId) && (!aiOnly || category === 'AI research') ? [{ ...record, category, title }] : [];
  }).sort((a, b) => b.date.localeCompare(a.date));
}

function renderTimeline(items) {
  const list = byId('research-timeline');
  list.hidden = !items.length;
  list.replaceChildren(...items.map(item => {
    const row = el('li');
    const date = el('time', dateFormat.format(new Date(item.date)));
    date.dateTime = item.date;
    const heading = el('div');
    heading.append(el('span', item.category, 'tag'), date);
    row.append(heading, link(item.url, item.title));
    return row;
  }));
}

export function shareScenario() {
  if (view === 'future' && chartModel?.projection.length) {
    const { origin, projection, envelope, crossing } = chartModel;
    const preset = technologyScenarios[technology];
    const isDemo = release?.mode === 'fixture';
    const custom = customBaseline || Math.abs(Number(controls.growth.value) - technologyGrowth(preset)) > 1e-9 ||
      Number(controls.reduction.value) !== preset.reduction;
    const badge = isDemo ? 'Demo scenario' : custom ? 'Custom scenario'
      : technology === 'accelerated' ? 'Accelerated scenario' : 'Roadmap scenario';
    return { kind: 'quantum', origin, projection, envelope, crossing, badge, units: isDemo ? 'Demo units' : 'Working quantum bits',
      label: isDemo || custom ? badge : preset.label };
  }
  if (view === 'future' && technology === 'classical' && classicalModel) {
    return { kind: 'classical', ...classicalModel, label: 'Classical simulation' };
  }
  if (activeMilestones.length) {
    return { kind: 'research', milestones: activeMilestones.slice(0, 4), label: view === 'observed' ? 'Published milestones' : 'AI research' };
  }
  if (network.value !== 'overview') return null;
  const science = release?.science?.bitcoin;
  if (!science) return null;
  const scenario = { ...scenarioDefaults(), initial: science.roadmap.start.qubits, requirement: science.study.options[0].qubits,
    growth: 1 + (science.roadmap.annualGrowth ?? roadmapGrowth(science.roadmap)) };
  const model = simulate(scenario);
  if (!model) return null;
  return {
    kind: 'quantum', origin: Date.UTC(science.roadmap.start.year, 0, 1), projection: model.samples,
    crossing: crossoverPoint(model, scenario), units: 'Working quantum bits', label: technologyScenarios.quantum.label, badge: 'Roadmap scenario',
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
  const showWizard = !historical && !overviewActive && tech.quantum;
  const classical = !historical && !overviewActive && technology === 'classical';
  const ai = !historical && !overviewActive && technology === 'ai';
  activeMilestones = !overviewActive && (historical && !demo || ai) ? timelineFor(id, references, ai) : [];
  renderTimeline(activeMilestones);
  const measured = release?.mode === 'live' ? release.comparison[id] : null;
  const hasMeasurement = historical && Number.isFinite(measured?.measured) && Number.isFinite(measured?.threshold);
  byId('published-resources').hidden = !hasMeasurement;
  if (hasMeasurement) {
    byId('verdict-title').textContent = measured.status;
    byId('evidence-date').textContent = fmt.format(measured.measured) + ' compared with ' + fmt.format(measured.threshold) + ' required';
  }
  const events = showWizard ? forecastEvents(scenario, rollout, crossing, references) : [];
  byId('forecast-events').hidden = !events.length;
  chartModel = { origin, past: points.length ? past : [], projection, envelope, selected: point, crossing, events,
    milestones: visits.map(mark => past[mark.index]), tooltip: inspected != null };
  geometry = null;

  byId('race-body').classList.toggle('has-wizard', showWizard);
  byId('network-overview').hidden = !overviewActive;
  byId('explore').hidden = !showWizard;
  byId('signature-chart').hidden = overviewActive;
  byId('chart-mode').hidden = overviewActive;
  byId('technologies').hidden = overviewActive;
  if (overviewActive) overview();
  observed.setAttribute('aria-pressed', String(!overviewActive && historical));
  future.setAttribute('aria-pressed', String(!overviewActive && !historical && tech.quantum));
  for (const button of ranges) button.setAttribute('aria-pressed', String(Number(button.dataset.range) === limit));
  for (const button of byId('preset-group').children) button.setAttribute('aria-pressed', String(!historical && button.dataset.technology === technology));
  byId('range-group').hidden = !historical || !demo;
  for (const element of [canvas, byId('chart-key'), byId('scrubber')]) element.hidden = !points.length;
  byId('envelope-key').hidden = historical;
  byId('chart-key').classList.toggle('projected', !historical);
  byId('chart-text').textContent = historical
    ? demo ? 'Demo history' : 'Lab results, research estimates and upgrade plans'
    : classical ? 'A simulation using the speeds you enter'
    : ai ? 'What researchers have reported so far'
    : model ? 'Future scenario based on your settings' : 'Enter starting values to draw your scenario';
  byId('resource-title').textContent = historical ? 'Published milestones'
    : classical ? 'How much does faster computing change the picture?'
    : ai ? 'What AI research has found' : 'Quantum computing vs. the attack threshold';
  byId('mechanism').textContent = lenses[id]?.displayTitle ?? Object.values(lenses).map(lens => lens.name).join(' and ');
  byId('coin').textContent = lenses[id]?.icon ?? '◎';
  byId('coin').dataset.network = id;

  const speedup = Number(efficiency.value);
  const duration = operations.validity.valid && efficiency.validity.valid ? classicalYears(Number(operations.value), speedup) : null;
  classicalModel = classical && duration !== null ? { years: duration, speedup } : null;
  byId('classical-result').hidden = !classical;
  classicalCanvas.hidden = !classicalModel;
  byId('classical-duration').textContent = duration === null ? 'Enter a positive rate and a speedup of at least 1×.'
    : 'Estimated time at these inputs · ' + describeDuration(duration);

  const guide = byId('race-guide');
  const guideSlot = byId(showWizard ? 'wizard-guide' : 'visual-guide');
  if (guide.parentElement !== guideSlot) guideSlot.append(guide);
  byId('guide-title').textContent = showWizard ? 'How the chart and defense plan work' : 'About this view';
  byId('chart-guide-text').textContent = historical
    ? demo ? 'This practice chart uses fictional observations.'
      : 'Lab results, estimates and proposal dates describe different kinds of progress. The timeline shows what was published and when.'
    : classical ? 'The dot shows your selected speedup. The line shows how the estimate changes as a method gets faster. Each axis uses equal spacing for equal multipliers.'
    : ai ? 'Research disclosures tell us what has been reported. AI has found weaknesses in some cryptography. The public disclosures do not quantify a speedup against these transaction signatures.'
    : 'The pink line shows how large a quantum computer might get. The green line shows what an attack might need. The defense plan changes when protection starts and how long people take to switch.';
  byId('calculation-text').textContent = showWizard
    ? 'The lines compare working quantum bits (logical qubits). Each step up the scale represents a tenfold increase. If the lines meet, the machine would still have to run the whole attack reliably. The attack-efficiency multiplier is applied over ' +
      improvementPeriod + ' years. The model counts a steady switch to new protection after the date you choose.'
    : classical ? 'The estimate divides the standard work estimate of 2¹²⁸ elliptic-curve operations by your steps per second and assumed speedup. These inputs are hypothetical.'
    : historical && science ? 'The quantum attack study estimates ' + science.study.options.map(({ qubits, toffoli }) =>
      fmt.format(qubits) + ' logical qubits and ' + fmt.format(toffoli) + ' Toffoli gates').join(', or ') +
      '. Logical qubits are quantum bits built to handle errors. Toffoli gates are one kind of operation on those bits.'
    : '';
  const source = references.find(item => item.id === tech.evidenceId) ?? evidence.find(item => item.id === tech.evidenceId);
  const links = [link('#methodology', 'Full methodology ↗')];
  links[0].dataset.open = '';
  if (!historical && source) links.unshift(link(source.url, source.organization + ' ↗'));
  byId('calculation-sources').replaceChildren(...links);
  byId('scenario-result').hidden = !showWizard || !model;
  byId('quick-result').textContent = hasCrossing ? yearLabel(model.crossing) : 'Beyond ' + yearLabel(scenario.horizon);
  byId('activation-control').hidden = defense !== 'custom';
  byId('migration-control').hidden = defense !== 'custom';
  byId('growth-output').textContent = '+' + (Math.round(Number(controls.growth.value) * 10) / 10) + '% / yr';
  byId('reduction-output').textContent = '×' + controls.reduction.value;
  byId('activation-output').textContent = scenario.activation === null ? 'No upgrade' : yearLabel(scenario.activation);
  byId('migration-output').textContent = years(controls.migration.value);
  const inspection = inspected != null && !historical && point;
  const selected = inspection ? point.year : model?.crossing ?? scenario.horizon;
  const adoption = rollout.at(selected);
  paintAdoption(adoption, inspection ? 'Using new protection by ' + yearLabel(selected) :
    hasCrossing ? 'Using new protection when the lines meet' : 'Using new protection by ' + yearLabel(selected));
  adoptionCanvas.hidden = !showWizard || !model;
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

observed.addEventListener('click', () => setView('observed'));
function showQuantum() {
  if (!technologyScenarios[technology].quantum) setTechnology('quantum');
  setView('future');
}
future.addEventListener('click', showQuantum);
byId('explore-link').addEventListener('click', () => {
  if (network.value === 'overview') {
    network.value = 'bitcoin';
    network.dispatchEvent(new Event('change'));
  }
  showQuantum();
});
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
  setView('future');
});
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
resize.observe(classicalCanvas);
resize.observe(adoptionCanvas);
controls.horizon.value = scenarioDefaults().horizon;
setTechnology(technology);
setDefense(defense);
