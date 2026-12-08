const mongoose = require('mongoose');

const PreRouteInspectionSchema = new mongoose.Schema({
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
  date: {
    type: Date,
    default: Date.now
  },
  heure: String,
  pneus: {
    état: {
      type: String,
      enum: ['bon', 'usé', 'endommagé'],
      default: 'bon'
    },
    pression_ok: Boolean,
    notes: String
  },
  freins: {
    état: {
      type: String,
      enum: ['bon', 'faible', 'défaillant'],
      default: 'bon'
    },
    pédal_réponse: String,
    notes: String
  },
  feux: {
    avant_gauche: Boolean,
    avant_droit: Boolean,
    arrière_gauche: Boolean,
    arrière_droit: Boolean,
    indicateurs: Boolean,
    feu_recul: Boolean
  },
  essuie_glace: {
    état: {
      type: String,
      enum: ['bon', 'faible', 'cassé'],
      default: 'bon'
    }
  },
  liquide_refroidisseur: Boolean,
  liquide_frein: Boolean,
  huile_moteur: Boolean,
  ceintures_sécurité: Boolean,
  rétroviseurs: Boolean,
  carburant_level: {
    type: String,
    enum: ['plein', 'bon', 'faible'],
    required: true
  },
  kilométrage: Number,
  problèmes_détectés: [String],
  observations_générales: String,
  statut_approbation: {
    type: String,
    enum: ['approuvé', 'conditionnel', 'rejeté'],
    default: 'approuvé'
  },
  signature_chauffeur: String,
  créé_à: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('PreRouteInspection', PreRouteInspectionSchema);
