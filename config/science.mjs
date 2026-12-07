import { evidence } from './evidence.mjs';

const ref = id => evidence.find(item => item.id === id);
export const quantumStudy = {
  source: ref('secp256k1-estimate'), mechanism: 'secp256k1',
  options: [{ qubits: 1200, toffoli: 90_000_000 }, { qubits: 1450, toffoli: 70_000_000 }],
  kind: 'Published circuit estimates', scope: 'Bitcoin transaction signatures and Ethereum externally owned accounts',
};
export const quantumRoadmap = {
  source: ref('ibm-roadmap'),
  start: { year: 2029, qubits: 200, gates: 100_000_000 },
  end: { year: 2033, qubits: 2000, gates: 1_000_000_000 },
};
export const hardwareObservation = {
  source: ref('neutral-atom-logical'), qubits: 48, architecture: 'Neutral atoms', workload: 'Sampling circuits',
};
// Add only reviewed demonstrations of the full, comparable signature workload.
const reviewedQuantumObservations = [];

export function comparableQuantumObservations(records, sources, through) {
  const allowed = new Set(sources.filter(source => source.class === 'Peer-reviewed demonstration' ||
    source.class === 'Hardware demonstration').map(source => source.id));
  return (Array.isArray(records) ? records : []).filter(item => item?.benchmark === 'secp256k1-signature-workload' &&
    typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
    Number.isFinite(Date.parse(item.date)) && new Date(item.date).toISOString().slice(0, 10) === item.date &&
    item.date <= through && Number.isSafeInteger(item.capability) && item.capability > 0 &&
    quantumStudy.options.some(option => option.qubits === item.threshold) && allowed.has(item.sourceId))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export const classicalBits = 128;
export const classicalWork = 2 ** classicalBits;
export const secondsPerYear = 365.2425 * 86_400;
export function classicalYears(operationsPerSecond, efficiency = 1) {
  if (!Number.isFinite(operationsPerSecond) || operationsPerSecond <= 0 ||
      !Number.isFinite(efficiency) || efficiency < 1) return null;
  return classicalWork / operationsPerSecond / efficiency / secondsPerYear;
}
const recognizedUnits = '(logical qubits?|physical qubits?|qubits?|toffoli gates?|logical operations?|gates?)';
const multiplier = { million: 1e6, billion: 1e9 };
export function reportedQuantity(text) {
  const match = text.toLowerCase().replaceAll(',', '').match(new RegExp(
    '(?:^|[^0-9.])((?:under|up to|at most|fewer than|less than) |[<≤] ?)?([0-9]+(?:\\.[0-9]+)?) (?:(million|billion) )?' +
    recognizedUnits + '\\b'));
  if (!match) return null;
  const [, limit, amount, scale, unit] = match;
  const value = Number(amount) * (multiplier[scale] ?? 1);
  return Number.isSafeInteger(value) && value > 0 ? { value, unit: unit.replace(/s$/, ''), upperBound: Boolean(limit) } : null;
}

export function scienceFor(network, extracts = [], through = new Date().toISOString().slice(0, 10)) {
  if (!['bitcoin', 'ethereum'].includes(network)) return null;
  const extract = extracts.find(item => item.url === quantumStudy.source.url);
  const corroborated = extract?.quantities.some(quantity => quantity.unit === 'logical qubit' &&
    quantumStudy.options.some(option => option.qubits === quantity.value)) ?? false;
  const roadmapExtract = extracts.find(item => item.url === quantumRoadmap.source.url);
  const validatedTarget = roadmapExtract?.quantities.find(({ unit, value }) =>
    ['qubit', 'logical qubit'].includes(unit) && value === quantumRoadmap.start.qubits)?.value;
  const roadmap = { ...quantumRoadmap, start: { ...quantumRoadmap.start,
    qubits: validatedTarget ?? quantumRoadmap.start.qubits },
    extractedOn: validatedTarget ? roadmapExtract.collectedOn : null };
  return {
    study: { ...quantumStudy, extractedOn: corroborated ? extract.collectedOn : null },
    roadmap: { ...roadmap, annualGrowth: roadmapGrowth(roadmap) },
    hardwareObservation, classicalBits,
    observations: comparableQuantumObservations(reviewedQuantumObservations, evidence, through),
  };
}
export function roadmapGrowth({ start, end }) {
  return (end.qubits / start.qubits) ** (1 / (end.year - start.year)) - 1;
}

export const editorialDevelopments = ['ai-labs-disclosure', 'ncsc-ai-pq', 'eth-pq-update', 'secp256k1-estimate'].map(id => {
  const item = ref(id);
  return { url: item.url, date: item.date, title: ({
    'ai-labs-disclosure': 'OpenAI and Anthropic report weaknesses in internet cryptography',
    'ncsc-ai-pq': 'UK security agency reviews early AI research on encryption',
    'eth-pq-update': 'Ethereum Foundation outlines a plan for quantum-safe accounts',
    'secp256k1-estimate': 'Google estimates what a quantum attack on Bitcoin signatures would take',
  })[id] };
});
