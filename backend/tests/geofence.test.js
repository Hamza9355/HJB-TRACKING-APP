const test = require('node:test');
const assert = require('node:assert/strict');
const {
  distanceBetweenCoordinatesKm,
  hasExitedGeofence
} = require('../services/geofence');

test('calculates the distance between Casablanca and Rabat coordinates', () => {
  const distance = distanceBetweenCoordinatesKm(33.5731, -7.5898, 34.0209, -6.8416);
  assert.ok(distance > 85 && distance < 90);
});

test('requires travel beyond the configured radius plus the 10 km buffer', () => {
  assert.equal(hasExitedGeofence(20, 10), false);
  assert.equal(hasExitedGeofence(20.01, 10), true);
});
