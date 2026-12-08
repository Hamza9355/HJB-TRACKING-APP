const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildAlertEmail,
  getConfigurationError
} = require('../services/emailNotifications');

test('requires a recipient and complete SMTP credentials', () => {
  assert.match(getConfigurationError({}), /ALERT_EMAIL_TO/);
  assert.match(
    getConfigurationError({
      ALERT_EMAIL_TO: 'commercial@sfed.ma',
      SMTP_HOST: 'smtp.example.com',
      SMTP_USER: 'sender@example.com'
    }),
    /SMTP_USER and SMTP_PASS/
  );
});

test('accepts complete SMTP or legacy Gmail configuration', () => {
  assert.equal(getConfigurationError({
    ALERT_EMAIL_TO: 'commercial@sfed.ma',
    SMTP_HOST: 'smtp.example.com',
    SMTP_USER: 'sender@example.com',
    SMTP_PASS: 'private'
  }), null);

  assert.equal(getConfigurationError({
    ALERT_EMAIL_TO: 'commercial@sfed.ma',
    EMAIL_USER: 'sender@gmail.com',
    EMAIL_PASS: 'private',
    EMAIL_SERVICE: 'gmail'
  }), null);
});

test('formats an alert email with vehicle, severity and map link', () => {
  const email = buildAlertEmail({
    titre: 'Sortie de zone',
    type: 'géofencing',
    sévérité: 'élevée',
    description: 'La voiture a dépassé la limite.',
    valeur_alerte: 12,
    valeur_seuil: 10,
    date_création: '2026-12-08T10:00:00.000Z',
    vehicleId: { registration_number: '12345-A-6' },
    localisation: { latitude: 33.5, longitude: -7.6 }
  });

  assert.match(email.subject, /Sortie de zone/);
  assert.match(email.text, /12345-A-6/);
  assert.match(email.text, /élevée/);
  assert.match(email.text, /maps\?q=33\.5,-7\.6/);
});
