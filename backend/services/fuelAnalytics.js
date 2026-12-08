const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
};

const calculateFuelIntervals = (records, thresholdPercent = 15) => {
  const ordered = [...records].sort((a, b) => (
    new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime()
  ));
  const fullTankIndexes = ordered
    .map((record, index) => record.fullTank ? index : -1)
    .filter((index) => index >= 0);

  const intervals = [];
  for (let index = 1; index < fullTankIndexes.length; index += 1) {
    const previousIndex = fullTankIndexes[index - 1];
    const currentIndex = fullTankIndexes[index];
    const distanceKm = Number(ordered[currentIndex].odometerKm) -
      Number(ordered[previousIndex].odometerKm);
    const liters = ordered
      .slice(previousIndex + 1, currentIndex + 1)
      .reduce((sum, record) => sum + Number(record.liters || 0), 0);

    if (!Number.isFinite(distanceKm) || distanceKm <= 0 || liters <= 0) continue;

    intervals.push({
      fillupId: String(ordered[currentIndex]._id),
      consumptionLPer100Km: Math.round((liters / distanceKm) * 10000) / 100,
      distanceKm,
      liters
    });
  }

  return intervals.map((interval, index) => {
    const previousIntervals = intervals
      .slice(Math.max(0, index - 6), index)
      .map((item) => item.consumptionLPer100Km);
    const baseline = previousIntervals.length >= 3
      ? Math.round(median(previousIntervals) * 100) / 100
      : null;

    return {
      ...interval,
      baselineLPer100Km: baseline,
      thresholdPercent,
      isAnomaly: baseline !== null &&
        interval.consumptionLPer100Km > baseline * (1 + thresholdPercent / 100)
    };
  });
};

module.exports = { calculateFuelIntervals };
