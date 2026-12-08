const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isIdleThresholdReached,
  isMaintenanceDue,
  isWithinAllowedHours
} = require('../services/vehicleMonitoringRules');

test('checks allowed hours in the Casablanca time zone', () => {
  const schedule = {
    allowedDays: [1, 2, 3, 4, 5],
    allowedStartTime: '08:00',
    allowedEndTime: '18:00'
  };

  assert.equal(isWithinAllowedHours(new Date('2026-12-07T10:00:00Z'), schedule), true);
  assert.equal(isWithinAllowedHours(new Date('2026-12-07T20:00:00Z'), schedule), false);
  assert.equal(isWithinAllowedHours(new Date('2026-12-06T10:00:00Z'), schedule), false);
});

test('supports an allowed shift that crosses midnight', () => {
  const schedule = {
    allowedDays: [5],
    allowedStartTime: '22:00',
    allowedEndTime: '06:00'
  };

  assert.equal(isWithinAllowedHours(new Date('2026-12-11T22:30:00Z'), schedule), true);
  assert.equal(isWithinAllowedHours(new Date('2026-12-12T03:00:00Z'), schedule), true);
  assert.equal(isWithinAllowedHours(new Date('2026-12-12T08:00:00Z'), schedule), false);
});

test('does not apply an after-hours rule until days and times are configured', () => {
  assert.equal(isWithinAllowedHours(new Date(), { allowedDays: [] }), null);
});

test('detects maintenance due by date or odometer only when recorded', () => {
  const now = new Date('2026-12-07T12:00:00Z');
  assert.equal(isMaintenanceDue({ prochaine_maintenance: '2026-12-06' }, 1000, now), true);
  assert.equal(isMaintenanceDue({ prochain_kilométrage: 10000 }, 10000, now), true);
  assert.equal(isMaintenanceDue({ prochain_kilométrage: 10000 }, 9999, now), false);
  assert.equal(isMaintenanceDue({}, 9999, now), false);
});

test('alerts for engine idling at the configured minute threshold', () => {
  const idleSince = new Date('2026-12-07T12:00:00Z');
  assert.equal(isIdleThresholdReached(idleSince, new Date('2026-12-07T12:09:59Z'), 10), false);
  assert.equal(isIdleThresholdReached(idleSince, new Date('2026-12-07T12:10:00Z'), 10), true);
});
