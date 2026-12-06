import { el } from './dom.mjs';

const stages = ['Research', 'Proposal', 'Implementation', 'Testing', 'Activation', 'Adoption'];

export function defenseRoadmap(stage) {
  const road = el('ol', undefined, 'defense-rail');
  road.setAttribute('aria-label', 'Protection stages');
  const position = stages.indexOf(stage);
  for (const [index, label] of stages.entries()) {
    const step = el('li', label);
    if (index <= position) step.classList.add('reached');
    if (index === position) step.setAttribute('aria-current', 'step');
    road.append(step);
  }
  return road;
}
