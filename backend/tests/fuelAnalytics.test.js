const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateFuelIntervals } = require('../services/fuelAnalytics');

const fillup = (id, odometerKm, liters, fullTank = true) => ({
  _id: id,
  occurredAt: new Date(`2026-01-${String(Number(id) + 1).padStart(2, '0')}T12:00:00Z`),
  odometerKm,
  liters,
  fullTank
});

test('compares a full-to-full interval to the previous three intervals', () => {
  const records = [
    fillup('0', 1000, 10),
    fillup('1', 1100, 10),
    fillup('2', 1200, 10),
    fillup('3', 1300, 10),
    fillup('4', 1400, 12)
  ];

  const intervals = calculateFuelIntervals(records, 15);

  assert.equal(intervals.length, 4);
  assert.equal(intervals[2].baselineLPer100Km, null);
  assert.equal(intervals[3].baselineLPer100Km, 10);
  assert.equal(intervals[3].isAnomaly, true);
});

test('counts partial fills between confirmed full tanks', () => {
  const records = [
    fillup('1', 1000, 8),
    fillup('2', 1050, 2, false),
    fillup('3', 1100, 5)
  ];

  const [interval] = calculateFuelIntervals(records);

  assert.equal(interval.liters, 7);
  assert.equal(interval.distanceKm, 100);
  assert.equal(interval.consumptionLPer100Km, 7);
  assert.equal(interval.baselineLPer100Km, null);
  assert.equal(interval.isAnomaly, false);
});

test('ignores intervals with a decreasing or unchanged odometer', () => {
  const records = [
    fillup('1', 1000, 10),
    fillup('2', 1000, 10),
    fillup('3', 900, 10)
  ];

  assert.deepEqual(calculateFuelIntervals(records), []);
});
