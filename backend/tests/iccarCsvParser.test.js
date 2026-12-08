const test = require('node:test');
const assert = require('node:assert/strict');
const { parseIcCarCsv } = require('../services/iccarCsvParser');

test('parses icCar telemetry columns and empty fuel sensor values', () => {
  const csv = [
    '"Nom","Statut","Dernière connexion","Position","Vitesse","Pourcentage","Quantité","Prix","Distance","Odomètre (Odomètre)","Moteur (Moteur ON/OFF)"',
    '"VH-001, modèle","En ligne","07-12-2026 10:37:37","33.572995°, -7.563180°","52 KM/H","-","-","-","6377.97 Km","566531 km","On"'
  ].join('\n');

  assert.deepEqual(parseIcCarCsv(csv), [{
    sourceName: 'VH-001, modèle',
    status: 'En ligne',
    lastConnectedAt: new Date(2026, 11, 7, 10, 37, 37),
    latitude: 33.572995,
    longitude: -7.56318,
    speedKmh: 52,
    fuelPercent: null,
    fuelQuantity: null,
    fuelPrice: null,
    distanceKm: 6377.97,
    odometerKm: 566531,
    engineOn: true
  }]);
});

test('rejects exports missing the required odometer column', () => {
  assert.throws(
    () => parseIcCarCsv('"Nom","Vitesse"\n"VH-001","10 KM/H"'),
    /Nom, Vitesse et Odomètre sont requises/
  );
});
