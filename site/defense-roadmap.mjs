import { el } from './dom.mjs';

const stages = ['Research', 'Proposal', 'Implementation', 'Testing', 'Activation', 'Adoption'];

export function defenseName(item) {
  const names = {
    'bip-360': 'Reduce exposure in certain Bitcoin transactions',
    'bip-361': 'Switch away from older Bitcoin signatures',
    'eip-8141': 'Let Ethereum accounts use new protections',
    'eth-pq': 'Plan Ethereum’s upgrades against quantum attacks',
  };
  return names[item.evidenceId] ?? item.title;
}

export function defenseRoadmap(stage) {
  const road = el('ol', undefined, 'defense-rail');
  road.setAttribute('aria-label', 'Protection stages');
  const position = stages.indexOf(stage);
  const labels = ['Research', 'Proposal', 'Build', 'Testing', 'Goes live', 'Users switch'];
  for (const [index, label] of labels.entries()) {
    const step = el('li', label);
    if (index <= position) step.classList.add('reached');
    if (index === position) step.setAttribute('aria-current', 'step');
    road.append(step);
  }
  return road;
}
