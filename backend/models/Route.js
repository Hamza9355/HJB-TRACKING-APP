const mongoose = require('mongoose');

const RouteSchema = new mongoose.Schema({
  vehicleId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vehicle',
    required: true
  },
  driverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Driver',
    required: true
  },
  sessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LoadingSession'
  },
  point_départ: {
    latitude: Number,
    longitude: Number,
    adresse: String,
    heure: Date
  },
  point_arrivée: {
    latitude: Number,
    longitude: Number,
    adresse: String,
    heure: Date
  },
  waypoints: [{
    latitude: Number,
    longitude: Number,
    timestamp: Date,
    vitesse: Number,
    hauteur: Number
  }],
  distance_totale: Number, // km
  durée_totale: Number, // minutes
  vitesse_moyenne: Number, // km/h
  vitesse_max: Number, // km/h
  carburant_prévu: Number,
  carburant_réel: Number,
  temps_arrêt: Number, // minutes
  conditions_routes: {
    type: String,
    enum: ['excellente', 'bonne', 'mauvaise', 'dangereuse']
  },
  déviations: [{
    raison: String,
    distance_supplémentaire: Number,
    temps_supplémentaire: Number
  }],
  dépassements_vitesse: [{
    localisation: {
      latitude: Number,
      longitude: Number
    },
    vitesse: Number,
    limite: Number,
    timestamp: Date
  }],
  performance_score: {
    type: Number,
    min: 0,
    max: 100
  },
  statut: {
    type: String,
    enum: ['planifiée', 'en_cours', 'complétée', 'annulée'],
    default: 'planifiée'
  },
  observations: String,
  date_début: Date,
  date_fin: Date,
  créé_à: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Route', RouteSchema);
