const mongoose = require('mongoose');

const AlertSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['vitesse', 'géofencing', 'maintenance', 'carburant', 'température', 'sécurité'],
    required: true
  },
  vehicleId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vehicle',
    required: true
  },
  driverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Driver'
  },
  sessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LoadingSession'
  },
  fuelRecordId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FuelFillup',
    index: true
  },
  ruleCode: String,
  titre: {
    type: String,
    required: true
  },
  description: String,
  sévérité: {
    type: String,
    enum: ['critique', 'élevée', 'moyenne', 'basse'],
    default: 'moyenne'
  },
  valeur_alerte: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  valeur_seuil: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  localisation: {
    latitude: Number,
    longitude: Number,
    adresse: String
  },
  lu: {
    type: Boolean,
    default: false
  },
  résolu: {
    type: Boolean,
    default: false
  },
  date_création: {
    type: Date,
    default: Date.now
  },
  date_résolution: Date,
  action_prise: String,
  notes: String,
  emailNotificationStatus: {
    type: String,
    enum: ['pending', 'sending', 'sent', 'error'],
    default: 'pending'
  },
  emailNotificationAttemptedAt: Date,
  emailSentAt: Date,
  emailNotificationError: String,
  créé_à: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Alert', AlertSchema);
