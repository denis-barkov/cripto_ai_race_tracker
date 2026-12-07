import { comparableQuantumObservations, quantumRoadmap, roadmapGrowth, scienceFor, secondsPerYear } from '../config/science.mjs';
import { defenseName, defenseRoadmap } from './defense-roadmap.mjs';
import { lenses } from '../config/application.mjs';
import { defenses, evidence } from '../config/evidence.mjs';
import { aiShortcutDefault, autoFitHorizon, calendarDate, calendarYear, defaultTimeline, defensePlans, horizons, improvementPeriod, scenarioDefaults, siliconGrowthDefault, timelineLabel,
  simulate, simulateConventional, simulateMigration, technologyScenarios, yearOffset, yearStartOffset } from '../config/scenario.mjs';
import { drawAdoption, drawRace } from './chart.mjs';
import { byId, el, fmt, link } from './dom.mjs';

const observed = byId('observed');
const future = byId('future');
const canvas = byId('race-canvas');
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
let activeMilestones = [];
let technology = 'quantum';
let defense = 'timely';
let origin = Date.now();
let customBaseline = false;

const percent = fraction => Math.round(fraction * 100) + '%';
const largeYearUnits = ['thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion',
  'sextillion', 'septillion', 'octillion', 'nonillion', 'decillion', 'undecillion'];
function describeCount(value) {
  if (value < 1000) return fmt.format(Math.round(value));
  const group = Math.min(largeYearUnits.length, Math.floor(Math.log10(value) / 3));
  return Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(value / 1000 ** group) + ' ' + largeYearUnits[group - 1];
}

function axisCount(value) {
  if (value < 1000) return fmt.format(Math.round(value));
  const exponent = Math.floor(Math.log10(value));
  const mantissa = Math.round(value / 10 ** exponent * 10) / 10;
  return (mantissa === 1 ? '' : mantissa + '×') + '10' +
    [...String(exponent)].map(digit => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(digit)]).join('');
}

function describeDuration(duration) {
  if (duration < 1) {
    const seconds = duration * secondsPerYear;
    const [size, label] = [[86_400, 'days'], [3600, 'hours'], [60, 'minutes'], [1, 'seconds'], [0.001, 'milliseconds']]
      .find(([size]) => seconds >= size) ?? [0.001, 'milliseconds'];
    return fmt.format(seconds / size) + ' ' + label;
  }
  return describeCount(duration) + ' years';
}
const years = value => Number(value).toLocaleString('en', { maximumFractionDigits: 1 }) + ' yr';
const yearLabel = offset => String(calendarYear(origin, offset));
const pointLabel = point => point.date ? dateFormat.format(new Date(point.date))
  : chartModel.projection.at(-1)?.year > 100 ? (point.year === 0 ? 'Model start' : describeDuration(point.year) + ' from start')
  : forecastFormat.format(calendarDate(origin, point.year));

function recorded() {
  if (release?.mode === 'fixture') return release.demo?.series[network.value] ?? [];
  return comparableQuantumObservations(publishedScience()?.observations, release?.evidence ?? evidence,
    (release?.publishedAt ?? release?.slot ?? '').slice(0, 10));
}

function pathFor(samples) {
  return samples.map(point => ({ ...point, year: yearOffset(point.date, origin), label: month.format(new Date(point.date)) }));
}

const publishedScience = () => release?.mode === 'live' ? release.science?.[network.value] : null;
const scenarioScience = () => publishedScience() ?? (release?.mode !== 'fixture' ? scienceFor(network.value) : null);
const operations = byId('classical-operations');
const efficiency = byId('classical-efficiency');
const ordinaryGrowth = byId('ordinary-growth');

function setBaseline() {
  const sample = release?.mode === 'fixture' ? recorded().at(-1) : null;
  const science = scenarioScience();
  controls.initial.value = sample?.capability ?? science?.roadmap.start.qubits ?? '';
  controls.requirement.value = sample?.threshold ?? science?.study.options[0].qubits ?? '';
  customBaseline = false;
}

function technologyGrowth(preset) {
  const roadmap = scenarioScience()?.roadmap;
  return preset.quantum && roadmap ? 100 * (roadmap.annualGrowth ?? roadmapGrowth(roadmap)) + (preset.extraGrowth ?? 0) : preset.growth ?? 0;
}

function setTechnology(id) {
  technology = id;
  const values = technologyScenarios[id];
  controls.growth.value = technologyGrowth(values);
  controls.reduction.value = values.reduction ?? 1;
  if (!customBaseline) setBaseline();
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
  return { ...values, horizon: values.horizon || scenarioDefaults().horizon, growth: 1 + values.growth / 100, activation: defense === 'none' ? null : values.activation };
}

export function repaintRace() {
  if (!chartModel) return;
  geometry = drawRace(canvas, chartModel);
  if (!adoptionCanvas.hidden) drawAdoption(adoptionCanvas, adoptionModel);
}

function paintReadout(point) {
  const date = pointLabel(point);
  const source = view === 'observed' && release?.evidence?.find(item => item.id === point.sourceId);
  byId('readout-date').replaceChildren(source ? link(source.url, date + ' ↗') : date);
  const conventional = view === 'future' && !technologyScenarios[technology].quantum;
  const format = conventional ? describeCount : value => fmt.format(Math.round(value));
  byId('readout-capability').textContent = format(point.capability);
  byId('readout-threshold').textContent = format(point.threshold);
  pointInput.setAttribute('aria-valuetext', date + ', capability ' + format(point.capability) + ', requirement ' + format(point.threshold));
  if (conventional) byId('classical-duration').textContent = 'Estimated time at this speed · ' + describeDuration(point.threshold / point.capability);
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
    paintAdoption(point.adoption, 'Using new protection · ' + timelineLabel(origin, point.year, adoptionModel.scenario.horizon));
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

function forecastEvents(scenario, rollout, crossing, references, showRoadmap) {
  const ibm = references.find(item => item.id === 'ibm-roadmap') ?? evidence.find(item => item.id === 'ibm-roadmap');
  const roadmap = (showRoadmap ? ibm.milestones : []).filter(mark => mark.year >= calendarYear(origin, 0)).map(mark => ({
    year: Math.max(0, yearStartOffset(mark.year, origin)),
    label: mark.label, kind: 'roadmap', url: ibm.url, date: mark.year,
  }));
  const milestones = [
    ...roadmap,
    { year: release?.mode === 'fixture' && showRoadmap && recorded().length ? 0 : null, label: 'Latest simulated sample', kind: 'sample' },
    { year: rollout.activation, label: 'New protection starts', kind: 'protection' },
    { year: rollout.completion, label: 'Switch to new protection ends', kind: 'protection' },
    { year: crossing?.year ?? null, label: 'Lines meet in this model', kind: 'crossover' },
  ].filter(event => event.year !== null && event.year >= 0 && event.year <= scenario.horizon)
    .sort((a, b) => a.year - b.year);
  byId('forecast-events').replaceChildren(...milestones.map(event => {
    const label = (event.date ?? timelineLabel(origin, event.year, scenario.horizon)) + ' · ' + event.label;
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

function timelineFor(networkId, references) {
  return researchItems.flatMap(([id, category, title]) => {
    const record = references.find(item => item.id === id) ?? evidence.find(item => item.id === id);
    return record?.networks.includes(networkId) ? [{ ...record, category, title }] : [];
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
    const preset = technologyScenarios[technology];
    const isDemo = release?.mode === 'fixture';
    const { selected, tooltip, ...forecast } = chartModel;
    return { ...forecast, kind: preset.quantum ? 'quantum' : 'conventional', label: preset.label,
      badge: isDemo ? 'Demo forecast' : 'Modeled forecast',
      units: preset.quantum ? isDemo ? 'Demo units' : 'Working quantum bits' : 'Attack calculations' };
  }
  if (view === 'observed' && release?.mode === 'live' && chartModel?.past.length) {
    return { kind: 'measured', origin, past: chartModel.past, units: 'Working quantum bits', badge: 'Published lab results',
      label: 'Comparable lab results' };
  }
  if (activeMilestones.length) {
    return { kind: 'research', milestones: activeMilestones.slice(0, 4), label: 'Published milestones' };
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

function crossoverSummary(model) {
  if (!model) return { title: '', detail: '', protection: '' };
  const target = model.estimatedCrossing;
  if (target === null) return { title: 'No crossover at these settings',
    detail: 'The modeled computing power stays below the attack estimate.', protection: '' };
  const remaining = Math.max(0, target - yearOffset(new Date().toISOString(), origin));
  const title = target === 0 ? 'Threshold reached at the model start' : target > 100
    ? 'About ' + describeCount(remaining) + ' years from now' : 'Around ' + yearLabel(target);
  const shortcut = Number(efficiency.value);
  const distant = technology === 'ai' && shortcut > 1
    ? 'Even with a hypothetical ' + describeCount(shortcut) + '× AI shortcut, the estimated work would take centuries of growth to reach.'
    : 'At the selected rate, the estimated work would take centuries of growth to reach.';
  const timing = target === 0 ? '' : target > 100
    ? remaining >= 200 ? distant : 'This estimate assumes the selected rates continue for the entire period.'
    : remaining > 0 ? 'About ' + describeDuration(remaining) + ' from now under these assumptions.' : 'Under these assumptions.';
  const position = model.crossing === null ? 'Outside the selected window. ' : '';
  const detail = position + timing;
  const protection = model.activation === null ? 'This defense plan assumes no effective upgrade.'
    : model.completion < target ? 'Protection is fully in use before the modeled crossover.'
    : model.completion === target ? 'The switch finishes at the modeled crossover.'
    : model.activation >= target ? 'Protection starts ' + (model.activation === target ? 'at' : 'after') + ' the modeled crossover.'
    : 'Protection starts before the crossover, with ' + percent(model.at(target)) + ' switched by then.';
  return { title, detail, protection };
}

function render() {
  const id = network.value;
  const overviewActive = id === 'overview';
  const historical = view === 'observed';
  const tech = technologyScenarios[technology];
  const demo = release?.mode === 'fixture' ? release.demo : null;
  const references = release?.evidence ?? evidence;
  const allSamples = recorded();
  byId('measured-update').hidden = release?.mode !== 'live' || !allSamples.length;
  const selectedSamples = allSamples.slice(-limit);
  const past = pathFor(historical ? selectedSamples : tech.quantum && demo ? allSamples : []);
  const scenario = readControls();
  const autoFit = controls.horizon.value === 'auto';
  const showWizard = !historical && !overviewActive;
  const conventional = showWizard && !tech.quantum;
  const ai = conventional && technology === 'ai';
  const shortcut = Number(efficiency.value);
  const conventionalInputs = { operationsPerSecond: Number(operations.value), growth: 1 + Number(ordinaryGrowth.value) / 100 };
  const valid = showWizard && (conventional ? operations.validity.valid : controls.initial.validity.valid && controls.requirement.validity.valid);
  const conventionalModel = speedup => simulateConventional({ ...scenario, ...conventionalInputs, speedup });
  const calculate = () => !valid ? null : conventional ? conventionalModel(ai ? shortcut : 1) : simulate(scenario);
  let model = calculate();
  if (autoFit && model) {
    const horizon = autoFitHorizon(model.estimatedCrossing, scenario.horizon);
    if (scenario.horizon !== horizon) {
      scenario.horizon = horizon;
      model = calculate();
    }
  }
  const rollout = model ?? simulateMigration(scenario);
  const projection = model?.samples ?? [];
  const envelope = projection.length && tech.quantum && !autoFit ? Object.values(technologyScenarios).filter(value => value.quantum)
    .map(value => simulate({ ...scenario, growth: 1 + technologyGrowth(value) / 100, reduction: value.reduction }).samples) : [];
  const baselineModel = projection.length && conventional && shortcut > 1 ? conventionalModel(1) : null;
  const scaleSeries = !autoFit && baselineModel ? [baselineModel.samples, conventionalModel(shortcut).samples] : [];
  const baseline = ai && baselineModel ? baselineModel.samples : [];
  const hasCrossing = model?.crossing != null;
  const crossing = crossoverPoint(model, conventional ? { initial: projection[0]?.capability, growth: conventionalInputs.growth } : scenario);
  const summary = crossoverSummary(model);
  const points = overviewActive ? [] : historical ? past : projection;
  const point = points[inspected ?? (historical ? points.length - 1 : 0)] ?? points.at(-1);
  const visits = historical && demo ? demo.milestones.flatMap(mark => {
    const index = mark.index - (allSamples.length - selectedSamples.length);
    return index < 0 || !past[index] ? [] : [{ ...mark, index }];
  }) : [];
  const science = publishedScience();
  activeMilestones = !overviewActive && historical && !demo ? timelineFor(id, references) : [];
  renderTimeline(activeMilestones);
  const measured = release?.mode === 'live' ? release.comparison[id] : null;
  const hasMeasurement = historical && Number.isFinite(measured?.measured) && Number.isFinite(measured?.threshold);
  byId('published-resources').hidden = !hasMeasurement;
  if (hasMeasurement) {
    byId('verdict-title').textContent = measured.status;
    byId('evidence-date').textContent = fmt.format(measured.measured) + ' compared with ' + fmt.format(measured.threshold) + ' required';
  }
  const events = showWizard && model ? forecastEvents(scenario, rollout, crossing, references, tech.quantum) : [];
  byId('forecast-events').hidden = !events.length;
  const defenseLabel = defenseSelect.selectedOptions[0]?.textContent;
  const elapsedFrom = scenario.horizon > 100 ? ' · years since ' + yearLabel(0) : '';
  const assumptions = !model ? null : {
    window: (autoFit ? 'Auto-fit · ' : '') + describeCount(scenario.horizon) + ' years' + elapsedFrom,
    defenseLabel,
    defenseDates: scenario.activation === null ? '' : 'Starts ' + timelineLabel(origin, scenario.activation, scenario.horizon) +
      ' · ' + describeDuration(scenario.migration) + ' to switch',
    customDefense: defense === 'custom',
    inputs: conventional
      ? [describeCount(conventionalInputs.operationsPerSecond) + ' starting calculations/sec',
        ordinaryGrowth.value + '% growth per year', ai ? shortcut + '× assumed AI shortcut' : '']
      : [fmt.format(scenario.initial) + ' working bits at start', fmt.format(scenario.requirement) + ' needed at start',
        fmt.format(100 * (scenario.growth - 1)) + '% growth per year', scenario.reduction + '× attack efficiency over ' + improvementPeriod + ' years'],
  };
  chartModel = { origin, past: points.length ? past : [], projection, envelope, scaleSeries, baseline,
    numberLabel: conventional ? axisCount : undefined, selected: point, crossing, events, summary, assumptions,
    milestones: visits.map(mark => past[mark.index]), tooltip: inspected != null };
  geometry = null;

  byId('race-body').classList.toggle('has-wizard', showWizard);
  byId('network-overview').hidden = !overviewActive;
  byId('explore').hidden = !showWizard;
  byId('signature-chart').hidden = overviewActive;
  byId('chart-mode').hidden = overviewActive;
  byId('technologies').hidden = overviewActive;
  byId('share-race-label').textContent = overviewActive ? 'Share overview' : historical ? 'Share evidence' : 'Share the forecast';
  byId('share-race').disabled = showWizard && !model;
  if (overviewActive) overview();
  observed.setAttribute('aria-pressed', String(!overviewActive && historical));
  future.setAttribute('aria-pressed', String(showWizard));
  for (const button of ranges) button.setAttribute('aria-pressed', String(Number(button.dataset.range) === limit));
  for (const button of byId('preset-group').children) button.setAttribute('aria-pressed', String(!historical && button.dataset.technology === technology));
  byId('range-group').hidden = !historical || allSamples.length < 7;
  for (const element of [canvas, byId('chart-key'), byId('scrubber')]) element.hidden = !points.length;
  byId('envelope-key').hidden = !envelope.length;
  byId('baseline-key').hidden = !baseline.length;
  byId('chart-key').classList.toggle('projected', !historical);
  const capabilityLabel = conventional ? 'Work possible in one year' : 'Quantum computing power';
  const thresholdLabel = conventional ? 'Estimated work an attack needs' : 'Power an attack may need';
  for (const id of ['capability-key', 'capability-label']) byId(id).textContent = capabilityLabel;
  for (const id of ['threshold-key', 'threshold-label']) byId(id).textContent = thresholdLabel;
  const caption = byId('chart-text');
  caption.textContent = showWizard && !model ? 'Enter valid starting values to draw your scenario.' : historical && demo ? 'Demo history' : '';
  caption.hidden = !caption.textContent;
  byId('chart-reading').textContent = model ? [
    conventional ? 'Attack calculations' : demo ? 'Demo units' : 'Working quantum bits',
    'log scale', assumptions.window,
  ].join(' · ') : '';
  byId('resource-title').textContent = historical ? allSamples.length && !demo ? 'Comparable lab results' : 'Published milestones'
    : 'Computing power vs. the attack estimate';
  byId('mechanism').textContent = lenses[id]?.displayTitle ?? Object.values(lenses).map(lens => lens.name).join(' and ');
  byId('coin').textContent = lenses[id]?.icon ?? '◎';
  byId('coin').dataset.network = id;
  byId('quantum-settings').hidden = !showWizard || conventional;
  byId('conventional-settings').hidden = !conventional;
  byId('ai-speedup').hidden = !ai;
  byId('ordinary-growth-output').textContent = ordinaryGrowth.value === '0' ? 'Same speed each year' : '+' + ordinaryGrowth.value + '% / yr';
  byId('classical-duration').hidden = !conventional || !point;

  const guide = byId('race-guide');
  const guideSlot = byId(showWizard ? 'wizard-guide' : 'visual-guide');
  if (guide.parentElement !== guideSlot) guideSlot.append(guide);
  byId('guide-title').textContent = showWizard ? 'How the chart works' : 'About this view';
  byId('chart-guide-text').textContent = historical
    ? demo ? 'This practice chart uses fictional observations.'
      : 'Lab results, estimates and proposal dates describe different kinds of progress. The timeline shows what was published and when.'
    : conventional ? 'The pink line shows how many relevant calculations ordinary chips could do in one year. The green line shows the estimated number an attack would need. The AI shortcut changes how much work the attack needs. The default silicon growth is an illustrative 10% a year. Silicon + AI starts with a hypothetical 1,000× shortcut.'
    : 'The pink line shows how large a quantum computer might get. The green line shows what an attack might need. Forecasts use published targets and your settings. The defense plan controls when protection starts and how long people take to switch.';
  byId('calculation-text').textContent = showWizard && tech.quantum
    ? 'The lines compare working quantum bits (logical qubits). Equal space on the vertical scale represents equal ratios. If the lines meet, the machine would still have to run the whole attack reliably. The attack-efficiency multiplier is applied over ' +
      improvementPeriod + ' years. The model counts a steady switch to new protection after the date you choose. Auto-fit extends this scenario. Use a fixed window to compare all four.'
    : conventional ? 'The baseline attack estimate is 2¹²⁸ elliptic-curve operations. A 10× AI shortcut assumes one tenth of the work. The starting rate is an illustrative one trillion useful operations per second. The 10% rate shows gradual improvement and the 1,000× preset tests a very large shortcut. Both are assumptions. The scale is logarithmic and each tenfold increase takes equal space. A meeting means the estimated work fits into one year at the simulated speed. Auto-fit extends the current scenario. Use a fixed window to compare all four.'
    : historical && science ? 'The quantum attack study estimates ' + science.study.options.map(({ qubits, toffoli }) =>
      fmt.format(qubits) + ' logical qubits and ' + fmt.format(toffoli) + ' Toffoli gates').join(', or ') +
      '. Logical qubits are quantum bits built to handle errors. Toffoli gates are one kind of operation on those bits.'
    : '';
  if (elapsedFrom) byId('calculation-text').append(' The timeline counts years from ' + yearLabel(0) + '.');
  const source = references.find(item => item.id === tech.evidenceId) ?? evidence.find(item => item.id === tech.evidenceId);
  const links = [link('#methodology', 'Full methodology ↗')];
  links[0].dataset.open = '';
  if (!historical && source) links.unshift(link(source.url, source.organization + ' ↗'));
  byId('calculation-sources').replaceChildren(...links);
  byId('scenario-result').hidden = !showWizard || !model;
  byId('outcome-label').textContent = conventional ? 'When one year of computing could be enough' : 'Modeled resource crossover';
  byId('quick-result').textContent = summary.title;
  byId('outcome-summary').textContent = summary.detail;
  byId('protection-summary').textContent = summary.protection;
  byId('fit-crossover').hidden = !model || autoFit || model.estimatedCrossing === null || hasCrossing;
  byId('activation-control').hidden = defense !== 'custom';
  byId('migration-control').hidden = defense !== 'custom';
  byId('growth-output').textContent = '+' + (Math.round(Number(controls.growth.value) * 10) / 10) + '% / yr';
  byId('reduction-output').textContent = '×' + controls.reduction.value;
  byId('activation-output').textContent = scenario.activation === null ? 'No upgrade' : yearLabel(scenario.activation);
  byId('migration-output').textContent = years(controls.migration.value);
  const inspection = inspected != null && !historical && point;
  const selected = inspection ? point.year : model?.crossing ?? scenario.horizon;
  const adoption = rollout.at(selected);
  paintAdoption(adoption, hasCrossing && !inspection ? 'Using new protection at the crossover'
    : 'Using new protection · ' + timelineLabel(origin, selected, scenario.horizon));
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
  origin = release?.mode === 'fixture' ? Date.parse(recorded().at(-1)?.date ?? release.slot)
    : Date.UTC(science?.roadmap.start.year ?? quantumRoadmap.start.year, 0, 1);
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
  button.addEventListener('click', () => {
    const switched = id !== technology || view !== 'future';
    setTechnology(id);
    setView('future');
    if (switched) canvas.classList.add('scenario-changed');
  });
  byId('preset-group').append(button);
}
canvas.addEventListener('animationend', () => canvas.classList.remove('scenario-changed'));
for (const [id, plan] of Object.entries(defensePlans)) defenseSelect.append(option(id, plan.label));
defenseSelect.append(option('custom', 'Custom dates'));
for (const horizon of horizons) controls.horizon.append(option(horizon, horizon + ' years'));
controls.horizon.append(option('auto', 'Auto-fit Crossover'));
byId('fit-crossover').addEventListener('click', () => {
  controls.horizon.value = 'auto';
  setView('future', true);
  controls.horizon.focus({ preventScroll: true });
});

observed.addEventListener('click', () => setView('observed'));
byId('measured-update').addEventListener('click', () => setView('observed'));
function showFuture() {
  setView('future');
}
future.addEventListener('click', showFuture);
byId('explore-link').addEventListener('click', () => {
  if (network.value === 'overview') {
    network.value = 'bitcoin';
    network.dispatchEvent(new Event('change'));
  }
  showFuture();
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
  customBaseline = false;
  setTechnology(technology);
  setDefense(defense === 'custom' ? 'timely' : defense);
  controls.horizon.value = defaultTimeline;
  operations.value = operations.defaultValue;
  ordinaryGrowth.value = siliconGrowthDefault;
  efficiency.value = aiShortcutDefault;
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
for (const input of [operations, ordinaryGrowth, efficiency]) input.addEventListener('input', () => setView('future'));
resize.observe(canvas);
resize.observe(adoptionCanvas);
controls.horizon.value = defaultTimeline;
ordinaryGrowth.value = siliconGrowthDefault;
efficiency.value = aiShortcutDefault;
setTechnology(technology);
setDefense(defense);
