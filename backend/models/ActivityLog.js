const mongoose = require('mongoose');

const ActivityLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  action: {
    type: String,
    required: true // "login", "create_session", "delete_vehicle", etc
  },
  ressource_type: {
    type: String,
    enum: ['user', 'vehicle', 'session', 'driver', 'alert', 'maintenance', 'route'],
    required: true
  },
  ressource_id: mongoose.Schema.Types.ObjectId,
  details: mongoose.Schema.Types.Mixed,
  avant: mongoose.Schema.Types.Mixed, // Valeur avant modification
  après: mongoose.Schema.Types.Mixed, // Valeur après modification
  adresse_ip: String,
  user_agent: String,
  statut: {
    type: String,
    enum: ['succès', 'erreur', 'en_cours'],
    default: 'succès'
  },
  message_erreur: String,
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  créé_à: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('ActivityLog', ActivityLogSchema);
