import { settings } from './application.mjs';

export const defaults = settings.scenario;
export const scenarioDefaults = () => ({
  initial: defaults.initial, requirement: defaults.reference, growth: defaults.presets.reference, reduction: defaults.improvement,
  activation: defaults.activation, migration: defaults.migration, horizon: defaults.horizon,
});

export function simulate({ initial, requirement, growth, reduction, activation, migration, horizon }) {
  if (![initial, requirement, growth, reduction, activation, migration, horizon].every(Number.isFinite) ||
      initial <= 0 || requirement <= 0 || growth < 1 || reduction < 1 || activation < 0 || migration <= 0 ||
      horizon < 1 || horizon > 50) return null;
  const annualFactor = Math.log(growth) + Math.log(reduction) / horizon;
  const crossing = initial >= requirement ? 0 : annualFactor > 0 ? Math.log(requirement / initial) / annualFactor : Infinity;
  const adoptionAt = year => Math.max(0, Math.min(1, (year - activation) / migration));
  return {
    crossing: crossing <= horizon ? crossing : null,
    remaining: crossing <= horizon ? 1 - adoptionAt(crossing) : null,
    adoptionAtEnd: adoptionAt(horizon),
    samples: Array.from({ length: 31 }, (_, index) => {
      const year = horizon * index / 30;
      return { year, capability: initial * growth ** year, threshold: requirement / reduction ** (year / horizon), adoption: adoptionAt(year) };
    }),
  };
}
