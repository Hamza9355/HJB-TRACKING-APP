const nodemailer = require('nodemailer');
const Alert = require('../models/Alert');

let transporter;
let configurationWarningLogged = false;

const getConfigurationError = (environment = process.env) => {
  if (!environment.ALERT_EMAIL_TO) return 'ALERT_EMAIL_TO is not configured';

  if (environment.SMTP_HOST) {
    if (!environment.SMTP_USER || !environment.SMTP_PASS) {
      return 'SMTP_USER and SMTP_PASS are required when SMTP_HOST is configured';
    }
    return null;
  }

  if (!environment.EMAIL_USER || !environment.EMAIL_PASS) {
    return 'Configure SMTP_HOST, SMTP_USER, SMTP_PASS and ALERT_EMAIL_TO';
  }
  return null;
};

const createTransporter = (environment = process.env) => {
  if (environment.SMTP_HOST) {
    return nodemailer.createTransport({
      host: environment.SMTP_HOST,
      port: Number(environment.SMTP_PORT || 587),
      secure: environment.SMTP_SECURE === 'true',
      auth: {
        user: environment.SMTP_USER,
        pass: environment.SMTP_PASS
      }
    });
  }

  return nodemailer.createTransport({
    service: environment.EMAIL_SERVICE || 'gmail',
    auth: {
      user: environment.EMAIL_USER,
      pass: environment.EMAIL_PASS
    }
  });
};

const getTransporter = () => {
  if (!transporter) transporter = createTransporter(process.env);
  return transporter;
};

const sendEmail = async (message) => {
  const configurationError = getConfigurationError();
  if (configurationError) {
    throw new Error(`Configuration courriel incomplète : ${configurationError}`);
  }

  return getTransporter().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER || process.env.EMAIL_USER,
    ...message
  });
};

const buildAlertEmail = (alert) => {
  const vehicle = alert.vehicleId;
  const vehicleName = vehicle && typeof vehicle === 'object'
    ? vehicle.registration_number
    : 'Véhicule';
  const lines = [
    `Alerte SFED-TRAKING — ${alert.titre}`,
    '',
    `Véhicule : ${vehicleName}`,
    `Type : ${alert.type}`,
    `Sévérité : ${alert.sévérité}`,
    `Description : ${alert.description || 'Aucun détail supplémentaire.'}`,
    `Valeur observée : ${alert.valeur_alerte}`,
    `Seuil : ${alert.valeur_seuil}`,
    `Date : ${new Date(alert.date_création || Date.now()).toLocaleString('fr-FR', { timeZone: 'Africa/Casablanca' })}`
  ];

  if (alert.localisation?.latitude != null && alert.localisation?.longitude != null) {
    lines.push(
      `Position : https://www.google.com/maps?q=${alert.localisation.latitude},${alert.localisation.longitude}`
    );
  }

  return {
    subject: `[SFED-TRAKING] ${alert.sévérité || 'Alerte'} — ${alert.titre}`,
    text: lines.join('\n')
  };
};

const sendPendingAlertEmails = async () => {
  const configurationError = getConfigurationError();
  if (configurationError) {
    if (!configurationWarningLogged) {
      console.warn(`Envoi des alertes par courriel désactivé : ${configurationError}.`);
      configurationWarningLogged = true;
    }
    return 0;
  }
  configurationWarningLogged = false;

  const staleSendingBefore = new Date(Date.now() - 5 * 60 * 1000);
  let sentCount = 0;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const alert = await Alert.findOneAndUpdate(
      {
        $or: [
          { emailNotificationStatus: 'pending' },
          {
            emailNotificationStatus: 'error',
            emailNotificationAttemptedAt: { $lt: staleSendingBefore }
          },
          {
            emailNotificationStatus: 'sending',
            emailNotificationAttemptedAt: { $lt: staleSendingBefore }
          }
        ]
      },
      {
        $set: {
          emailNotificationStatus: 'sending',
          emailNotificationAttemptedAt: new Date()
        },
        $unset: { emailNotificationError: 1 }
      },
      { new: true, sort: { date_création: 1 } }
    ).populate('vehicleId', 'registration_number');

    if (!alert) break;

    try {
      const email = buildAlertEmail(alert);
      await sendEmail({
        to: process.env.ALERT_EMAIL_TO,
        ...email
      });
      await Alert.updateOne(
        { _id: alert._id, emailNotificationStatus: 'sending' },
        {
          $set: {
            emailNotificationStatus: 'sent',
            emailSentAt: new Date()
          },
          $unset: { emailNotificationError: 1 }
        }
      );
      sentCount += 1;
    } catch (error) {
      console.error(`Échec d’envoi de l’alerte ${alert._id} par courriel : ${error.message}`);
      await Alert.updateOne(
        { _id: alert._id, emailNotificationStatus: 'sending' },
        {
          $set: {
            emailNotificationStatus: 'error',
            emailNotificationError: error.message.slice(0, 500)
          }
        }
      );
      break;
    }
  }

  return sentCount;
};

module.exports = {
  buildAlertEmail,
  getConfigurationError,
  sendEmail,
  sendPendingAlertEmails
};
