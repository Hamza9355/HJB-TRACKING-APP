const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeCityKey,
  parseNationalDieselPrice
} = require('../services/fuelPriceService');

test('parses the national MAD diesel price and published update date', () => {
  const html = '<main>Last update 2026-11-30 Price (MAD/Liter) Percent change Current price 15.55</main>';

  const result = parseNationalDieselPrice(html);

  assert.equal(result.pricePerLiter, 15.55);
  assert.equal(result.asOfDate.toISOString(), '2026-11-30T00:00:00.000Z');
});

test('normalizes city names for consistent receipt price lookup', () => {
  assert.equal(normalizeCityKey('Béni Mellal'), 'BENI-MELLAL');
});
