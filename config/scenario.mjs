import { classicalWork, quantumRoadmap, roadmapGrowth, secondsPerYear } from './science.mjs';

const accelerationPoints = 20;
export const technologyScenarios = {
  classical: {
    label: 'Silicon Computing', quantum: false,
    takeaway: 'With known methods, a direct attack would take an enormous amount of computing work.', evidenceId: 'nist-classical',
    measurement: 'Roughly 128 bits of classical security for 256-bit-order elliptic curves under known methods',
    comparison: 'Conventional computers use classical methods. Published security-strength estimates describe computational work, with no calendar date for a mathematical breakthrough.',
    outcome: 'A generic work estimate can be converted into a duration using a hypothetical elliptic-curve operations rate.',
  },
  ai: {
    label: 'Silicon + AI', quantum: false,
    takeaway: 'Explore what could happen if AI helped find a method that needs less work.', evidenceId: 'ncsc-ai-pq',
    measurement: 'No validated efficiency gain for these signature workloads',
    comparison: 'AI can accelerate research or uncover weaknesses. The cited research supplies no quantified improvement for these signature schemes.',
    outcome: 'Published AI research can be tracked by what was reported and what it applies to.',
  },
  quantum: {
    label: 'Quantum Computing', quantum: true,
    takeaway: 'Explore how announced plans for bigger quantum computers might change the picture.', evidenceId: 'ibm-roadmap',
    measurement: 'IBM’s Starling target pairs 200 logical qubits with 100 million operations',
    comparison: 'Reliable quantum operations change the computational problem. IBM’s fault-tolerance targets give context. The selected curve interpolates between the two announced qubit targets and extrapolates beyond them.',
    growth: 100 * roadmapGrowth(quantumRoadmap), reduction: 1,
  },
  accelerated: {
    label: 'Quantum + AI', quantum: true,
    takeaway: 'Explore what could change if hardware improves faster and attacks need less computing power.', evidenceId: 'secp256k1-estimate',
    measurement: 'Compare estimates by matched logical qubits, gate types, error budgets and execution time',
    comparison: 'Better attack algorithms could reduce the resources needed on a quantum system. The preset assumes faster hardware progress and algorithmic gains, with no quantified AI effect established.',
    growth: 100 * roadmapGrowth(quantumRoadmap) + accelerationPoints, extraGrowth: accelerationPoints, reduction: 2,
  },
};

export const defensePlans = {
  timely: { label: 'Timely upgrade', activation: 3, migration: 5 },
  delayed: { label: 'Delayed upgrade', activation: 8, migration: 7 },
  none: { label: 'No effective upgrade', activation: null, migration: 5 },
};

const defaultHorizon = 25;
export const horizons = [10, defaultHorizon, 50, 100];
export const defaultTimeline = 'auto';
export const siliconGrowthDefault = 10;
export const aiShortcutDefault = 1000;
export function autoFitHorizon(crossover, fallback = defaultHorizon) {
  return Number.isFinite(crossover) ? Math.max(horizons[0], Math.ceil(crossover * 1.12)) : fallback;
}
export const improvementPeriod = 15;
export const scenarioDefaults = () => ({
  growth: 1 + technologyScenarios.quantum.growth / 100,
  reduction: technologyScenarios.quantum.reduction,
  activation: defensePlans.timely.activation,
  migration: defensePlans.timely.migration,
  horizon: defaultHorizon,
});

const yearMs = secondsPerYear * 1000;

export const yearOffset = (date, origin) => (Date.parse(date) - origin) / yearMs;
export const yearStartOffset = (year, origin) => (Date.UTC(year, 0, 1) - origin) / yearMs;
export function calendarDate(origin, years) {
  const date = new Date(origin);
  const whole = Math.floor(years);
  const target = date.getUTCFullYear() + whole;
  const day = date.getUTCDate();
  date.setUTCFullYear(target, date.getUTCMonth(), 1);
  const lastDay = new Date(Date.UTC(target, date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return new Date(date.getTime() + (years - whole) * yearMs);
}
export const calendarYear = (origin, years) => calendarDate(origin, years).getUTCFullYear();

const offsetFormat = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
export const offsetLabel = years => offsetFormat.format(Math.round(years)) + ' yr';
export const timelineLabel = (origin, years, horizon) => horizon > 100 ? offsetLabel(years) : String(calendarYear(origin, years));

export function calendarTicks(origin, horizon, count) {
  if (horizon > 100) {
    return Array.from({ length: count }, (_, index) => {
      const year = horizon * (index / (count - 1));
      return { year, label: offsetLabel(year) };
    });
  }
  const start = calendarYear(origin, 0);
  const interval = Math.max(1, Math.ceil(horizon / (count - 1)));
  const years = [start];
  for (let offset = interval; offset < horizon; offset += interval) years.push(start + offset);
  years.push(start + horizon);
  return years.map((year, index) => ({
    year: index === 0 ? 0 : index === years.length - 1 ? horizon : yearStartOffset(year, origin),
    label: String(year),
  }));
}

export function simulateMigration({ activation, migration, horizon }) {
  if ((activation !== null && (!Number.isFinite(activation) || activation < 0)) ||
      !Number.isFinite(migration) || migration <= 0 || !Number.isFinite(horizon) || horizon <= 0) return null;
  const completion = activation === null ? null : activation + migration;
  const at = year => activation === null ? 0 : Math.max(0, Math.min(1, (year - activation) / migration));
  return { activation, completion, at, adoptionAtEnd: at(horizon) };
}

export function simulate({ initial, requirement, growth, reduction, activation, migration, horizon }) {
  const rollout = simulateMigration({ activation, migration, horizon });
  if (!rollout || ![initial, requirement, growth, reduction].every(Number.isFinite) ||
      initial <= 0 || requirement <= 0 || growth < 1 || reduction < 1) return null;
  const annualFactor = Math.log(growth) + Math.log(reduction) / improvementPeriod;
  const estimate = initial >= requirement ? 0 : annualFactor > 0 ? Math.log(requirement / initial) / annualFactor : Infinity;
  const estimatedCrossing = Number.isFinite(estimate) ? estimate : null;
  const crossing = estimatedCrossing !== null && estimatedCrossing <= horizon ? estimatedCrossing : null;
  return {
    estimatedCrossing, crossing,
    remaining: crossing === null ? null : 1 - rollout.at(crossing),
    samples: Array.from({ length: 31 }, (_, index) => {
      const year = horizon * (index / 30);
      return { year, capability: initial * growth ** year, threshold: requirement / reduction ** (year / improvementPeriod), adoption: rollout.at(year) };
    }),
    ...rollout,
  };
}

export function simulateConventional({ operationsPerSecond, growth, speedup, activation, migration, horizon }) {
  if (!Number.isFinite(speedup) || speedup < 1) return null;
  return simulate({
    initial: operationsPerSecond * secondsPerYear,
    requirement: classicalWork / speedup,
    growth, reduction: 1, activation, migration, horizon,
  });
}
