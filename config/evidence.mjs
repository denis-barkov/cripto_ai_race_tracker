export const evidence = [
  { id: 'willow-qec', title: 'Quantum error correction below threshold', organization: 'Google Quantum AI', date: '2024-12-09', class: 'Peer-reviewed demonstration', networks: ['bitcoin', 'ethereum'], url: 'https://www.nature.com/articles/s41586-024-08449-y', summary: 'A surface-code memory experiment demonstrated improving error suppression with increased code distance. Its workload does not match the signature-resource model.' },
  { id: 'bip-360', title: 'BIP 360 · Pay-to-Merkle-Root', organization: 'Bitcoin BIPs', date: '2026-02-10', class: 'Draft proposal', networks: ['bitcoin'], url: 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki', summary: 'Proposes an output type that removes the Taproot key path. Post-quantum signatures would require separate work.' },
  { id: 'bip-361', title: 'BIP 361 · Legacy signature sunset', organization: 'Bitcoin BIPs', date: '2026-02-11', class: 'Draft proposal', networks: ['bitcoin'], url: 'https://github.com/bitcoin/bips/blob/master/bip-0361.mediawiki', summary: 'Discusses phased migration away from legacy signatures, contingent on a post-quantum output type.' },
  { id: 'secp256k1-estimate', title: 'Resource estimates for elliptic-curve signatures', organization: 'Google Quantum AI and collaborators', date: '2026-03-30', class: 'Technical estimate', networks: ['bitcoin', 'ethereum'], url: 'https://quantumai.google/static/site-assets/downloads/cryptocurrency-whitepaper.pdf', summary: 'Models the resource requirements for a secp256k1 circuit. The estimate assumes a particular architecture and error budget. It provides no matched hardware observation.' },
  { id: 'eth-pq', title: 'Ethereum post-quantum roadmap', organization: 'Ethereum Foundation', date: null, class: 'Roadmap', networks: ['ethereum'], url: 'https://pq.ethereum.org/', summary: 'Tracks proposed execution, consensus and data availability upgrades. Work on signature agility and validation is separate from mainnet adoption.' },
  { id: 'ncsc-ai-pq', title: 'NCSC reviews AI-assisted cryptography research', organization: 'UK National Cyber Security Centre', date: '2026-12-01', class: 'Independent technical assessment', networks: ['bitcoin', 'ethereum'], url: 'https://www.ncsc.gov.uk/sites/default/files/2026-12/NCSC-statement-on-recent-post-quantum-cryptography-research.pdf', summary: 'The review describes theoretical progress on lattice problems. It supplies no measurement for the Bitcoin or Ethereum account-signature lens.' },
];

export const defenses = [
  { network: 'bitcoin', title: 'Pay-to-Merkle-Root', stage: 'Proposal', evidenceId: 'bip-360' },
  { network: 'bitcoin', title: 'Legacy signature migration', stage: 'Proposal', evidenceId: 'bip-361' },
  { network: 'ethereum', title: 'Signature agility and consensus migration', stage: 'Roadmap', evidenceId: 'eth-pq' },
];

// Append reviewed public corrections with { id, date, evidenceId, previous, reason }.
export const corrections = [];
