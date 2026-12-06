export const settings = Object.freeze({
  methodology: '2',
  cadenceHours: 12,
  manifestPollMs: 300_000,
  requestTimeoutMs: 12_000,
  feedMaxBytes: 2_000_000,
  sourceConcurrency: 5,
  ai: { model: 'gpt-6-luna', documents: 4, output: 900, timeout: 25_000, retry: 1, budget: 3,
    inputRate: 0.10, outputRate: 0.50, contentChars: 12_000 },
  community: { minimum: 10, readDays: 90, hourlyReview: 5, dailyLimit: 20, maxPages: 50 },
});

export const lenses = {
  bitcoin: { name: 'Bitcoin', symbol: 'BTC', icon: '₿', mechanism: 'Bitcoin transaction signatures', displayTitle: 'How Bitcoin protects transactions', scope: 'ECDSA and Schnorr signatures on secp256k1.', explanation: 'Published circuit estimates and hardware experiments use different workloads. The required reliability, throughput and runtime have yet to be demonstrated together for this lens.' },
  ethereum: { name: 'Ethereum', symbol: 'ETH', icon: '◆', mechanism: 'Ethereum account signatures', displayTitle: 'How Ethereum protects accounts', scope: 'ECDSA on secp256k1 for externally owned accounts.', explanation: 'This lens covers account signatures. Validator BLS signatures, smart accounts and proof systems require separate models. Comparable hardware evidence is unavailable.' },
};

export const questions = [
  { title: 'Who do you expect to be ahead by 2035?', options: ['Blockchain defenses', 'AI and quantum capabilities', 'Unsure'] },
  { title: 'When might quantum computing become a practical threat to current blockchain signatures?', options: ['Within 2 years', '2–5 years', '5–10 years', 'Later or never', 'Unsure'] },
  { title: 'Has this changed your Bitcoin or blockchain-related plans?', options: ['No change', 'Reducing exposure', 'Increasing exposure', 'Waiting for upgrades', 'Not applicable or prefer not to say'] },
];
