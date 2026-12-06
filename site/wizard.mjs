import { lenses } from '../config/application.mjs';
import { defaults, simulate } from '../config/scenario.mjs';
import { drawRace } from './chart.mjs';
import { currentScenario } from './race-controls.mjs';
import { byId, el } from './dom.mjs';

const dialog = byId('wizard');
const body = byId('wizard-body');
const preview = byId('wizard-chart');
const title = byId('wizard-title');
const next = byId('next-wizard');
const back = byId('back-wizard');
const titles = ['Choose a network', 'Set the hardware pace', 'Set algorithmic improvement', 'Set defense adoption', 'Review your outcome'];
let step;
let scenario;
let network;

function field(label, input) {
  const wrapper = el('div', undefined, 'wizard-field');
  input.id = 'wizard-' + input.dataset.key;
  const description = el('label', label);
  description.htmlFor = input.id;
  wrapper.append(description, input);
  return wrapper;
}

function numeric(label, key, min, max, increment) {
  const input = el('input');
  input.type = 'number';
  input.required = true;
  input.min = min;
  input.max = max;
  input.step = increment;
  input.value = scenario[key];
  input.dataset.key = key;
  return field(label, input);
}

function choices(label, options, key, value) {
  const select = el('select');
  select.dataset.key = key;
  for (const [parameter, name] of options) {
    const option = el('option', name);
    option.value = parameter;
    select.append(option);
  }
  select.value = value;
  return field(label, select);
}

function paceOptions() {
  const options = Object.entries(defaults.presets).map(([name, value]) => [value, name[0].toUpperCase() + name.slice(1) + ' · ×' + value]);
  if (!options.some(([value]) => value === scenario.growth)) options.push([scenario.growth, 'Custom · ×' + scenario.growth.toFixed(2)]);
  return options;
}

function advanced(...items) {
  const details = el('details', undefined, 'disclosure');
  details.append(el('summary', 'Advanced parameters'), ...items);
  return details;
}

function show(focusTitle = true) {
  byId('step-label').textContent = 'STEP ' + (step + 1) + ' OF ' + titles.length + ' · HYPOTHETICAL';
  title.textContent = titles[step];
  title.tabIndex = -1;
  body.replaceChildren();
  preview.hidden = true;
  back.disabled = step === 0;
  next.textContent = step === titles.length - 1 ? 'Done' : 'Continue';
  if (step === 0) {
    body.append(el('p', 'This sandbox uses normalized illustrative values. A calibrated forecast is unavailable for both networks.'),
      choices('Network and signature lens', Object.entries(lenses).map(([id, lens]) => [id, lens.mechanism]), 'network', network));
  } else if (step === 1) {
    body.append(el('p', 'An annual multiplier controls how fast the hypothetical capability grows.'),
      choices('Quantum development pace', paceOptions(), 'growth', scenario.growth),
      advanced(numeric('Starting normalized capability', 'initial', .1, 10000, .1), numeric('Horizon in years', 'horizon', 1, 50, 1)));
  } else if (step === 2) {
    body.append(el('p', 'An improvement factor reduces the normalized resource required by the end of the scenario.'),
      numeric('Resource reduction factor', 'reduction', 1, 20, .1),
      advanced(numeric('Starting normalized requirement', 'requirement', .1, 10000, .1)));
  } else if (step === 3) {
    body.append(el('p', 'Once a hypothetical defense activates, legacy usage declines linearly over the migration period.'),
      numeric('Years until activation', 'activation', 0, 50, .5), numeric('Years to complete migration', 'migration', .5, 50, .5));
  } else {
    const result = simulate(scenario);
    const wording = !result ? 'Not estimable with these inputs.' : result.crossing === null
      ? 'Resource threshold not reached within ' + scenario.horizon + ' years.'
      : 'Modeled resource crossover in ' + result.crossing.toFixed(1) + ' years.';
    body.append(el('h3', wording), el('p', lenses[network].scope),
      el('p', 'Assumptions: ' + scenario.initial + ' starting capability, ' + scenario.requirement + ' required units, ×' + scenario.growth +
        ' annual growth and ×' + scenario.reduction + ' resource reduction over ' + scenario.horizon + ' years.'));
    if (result?.remaining !== null && result?.remaining !== undefined) {
      body.append(el('p', Math.round(result.remaining * 100) + '% modeled legacy usage remains at crossover, with activation in year ' +
        scenario.activation + ' and a ' + scenario.migration + '-year migration.'));
    }
    body.append(el('p', 'Practical feasibility remains unknown. Reliability, gate budget and runtime require separate evidence.'),
      el('h3', 'Compare hardware paces'));
    const list = el('ul');
    for (const [name, growth] of Object.entries(defaults.presets)) {
      const estimate = simulate({ ...scenario, growth });
      list.append(el('li', name[0].toUpperCase() + name.slice(1) + ': ' + (estimate?.crossing == null
        ? 'no modeled crossover in the horizon' : estimate.crossing.toFixed(1) + ' years')));
    }
    body.append(list);
    if (result) {
      preview.hidden = false;
      drawRace(preview, { projection: result.samples });
    }
  }
  if (focusTitle) title.focus();
}

function save() {
  const inputs = body.querySelectorAll('[data-key]');
  for (const input of inputs) {
    if (input.validity.valid) continue;
    const details = input.closest('details');
    if (details) details.open = true;
    input.reportValidity();
    return false;
  }
  for (const input of inputs) {
    const { key } = input.dataset;
    if (key === 'network' && network !== input.value) {
      network = input.value;
      const { initial, requirement } = currentScenario(network);
      Object.assign(scenario, { initial, requirement });
    } else if (key !== 'network') scenario[key] = Number(input.value);
  }
  return true;
}

function reset() {
  network = byId('network').value;
  scenario = currentScenario(network);
  step = 0;
}

byId('open-wizard').addEventListener('click', () => {
  reset();
  dialog.showModal();
  show();
});
byId('close-wizard').addEventListener('click', () => dialog.close());
byId('reset-wizard').addEventListener('click', () => { reset(); show(); });
back.addEventListener('click', () => { if (save()) { step--; show(); } });
next.addEventListener('click', () => {
  if (step === titles.length - 1) dialog.close();
  else if (save()) { step++; show(); }
});
