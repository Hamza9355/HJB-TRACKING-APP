const test = require('node:test');
const assert = require('node:assert/strict');
const { parseFuelReceipt } = require('../services/fuelReceiptParser');

test('extracts liters, unit price, total and date from a French station ticket', () => {
  const parsed = parseFuelReceipt([
    'STATION SFED',
    'GASOIL',
    '07/12/2026',
    'QTE 32,00 L',
    'P.U 14,48 DH/L',
    'TOTAL TTC 463,36 DH'
  ].join('\n'));

  assert.equal(parsed.liters, 32);
  assert.equal(parsed.pricePerLiter, 14.48);
  assert.equal(parsed.totalAmount, 463.36);
  assert.equal(parsed.occurredAt, new Date(2026, 11, 7, 12).toISOString());
});

test('returns null for ticket fields not confidently recognized', () => {
  assert.deepEqual(parseFuelReceipt('STATION - GASOIL'), {
    liters: null,
    pricePerLiter: null,
    totalAmount: null,
    occurredAt: null
  });
});
