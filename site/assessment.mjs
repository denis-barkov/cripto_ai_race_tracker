export function riskHeadline(release, network) {
  if (release?.mode === 'fixture') return 'Demo data';
  if (release?.mode !== 'live') return 'Waiting for a research update';
  const comparisons = release.comparison ?? {};
  const reports = network === 'overview' ? Object.values(comparisons) : [comparisons[network]];
  if (reports.length && reports.every(report => report?.status === 'Insufficient evidence')) return 'No practical break shown';
  return reports.length === 1 && reports[0]?.status ? reports[0].status : 'See the evidence for each network';
}
