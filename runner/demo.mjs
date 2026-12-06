const dayMs = 86_400_000;
const isoDay = time => new Date(time).toISOString().slice(0, 10);

export function demoSnapshot(slot) {
  const day = Date.parse(slot);
  const series = (capability, threshold) => capability.map((value, index) => ({
    date: isoDay(day - (capability.length - 1 - index) * 30 * dayMs),
    capability: value,
    threshold: threshold[index],
  }));
  const bitcoin = series([118, 138, 151, 181, 200, 229, 265, 287, 307, 344, 369, 402],
    [945, 945, 922, 922, 906, 906, 864, 864, 835, 835, 812, 812]);
  const ethereum = series([96, 109, 117, 145, 164, 185, 201, 218, 246, 274, 298, 317],
    [988, 988, 988, 973, 947, 947, 922, 922, 894, 894, 878, 878]);
  return {
    series: { bitcoin, ethereum },
    milestones: [
      { index: 3, label: 'Higher sustained capacity' },
      { index: 6, label: 'Modeled requirement revised' },
      { index: 9, label: 'Reliability checkpoint' },
    ],
    community: {
      status: 'published', day: isoDay(day), accounts: 524, formUrl: null, submissions: 562,
      participation: { newAccounts: 189, returning: 335 }, changes: { matched: 280, changed: 36 },
      distributions: [[288, 157, 79], null, null],
      history: [[261, 168, 83], [258, 165, 79], [234, 159, 82], [227, 158, 81], [234, 151, 75], [212, 150, 77]]
        .map((outlook, index) => ({ day: isoDay(day - (index + 1) * dayMs), accounts: outlook.reduce((sum, value) => sum + value, 0), outlook })),
    },
  };
}
