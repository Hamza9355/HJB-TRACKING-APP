const mongoose = require('mongoose');

const FuelConsumptionSchema = new mongoose.Schema({
  sessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LoadingSession',
    required: true
  },
  vehicleId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vehicle',
    required: true
  },
  carburant_initial: {
    type: Number,
    required: true
  },
  carburant_final: {
    type: Number,
    required: true
  },
  carburant_consommé: {
    type: Number,
    computed: true
  },
  distance_parcourue: {
    type: Number,
    required: true
  },
  consommation_moyenne: {
    type: Number,
    computed: true // L/100km
  },
  coût_carburant: Number,
  prix_litre: Number,
  date: {
    type: Date,
    default: Date.now
  },
  conducteur: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Driver'
  },
  température_moteur: Number,
  régime_moteur: Number,
  notes: String,
  créé_à: {
    type: Date,
    default: Date.now
  }
});

// Calculer carburant consommé
FuelConsumptionSchema.pre('save', function(next) {
  this.carburant_consommé = this.carburant_initial - this.carburant_final;
  if (this.distance_parcourue > 0) {
    this.consommation_moyenne = (this.carburant_consommé / this.distance_parcourue) * 100;
  }
  next();
});

module.exports = mongoose.model('FuelConsumption', FuelConsumptionSchema);
