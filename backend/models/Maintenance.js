const mongoose = require('mongoose');

const MaintenanceSchema = new mongoose.Schema({
  vehicleId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vehicle',
    required: true
  },
  type: {
    type: String,
    enum: ['vidange', 'pneus', 'freins', 'filtre', 'révision', 'autre'],
    required: true
  },
  description: String,
  coût: Number,
  date: {
    type: Date,
    default: Date.now
  },
  technicien: String,
  prochaine_maintenance: Date,
  kilométrage: Number,
  prochain_kilométrage: {
    type: Number,
    min: 0
  },
  statut: {
    type: String,
    enum: ['complétée', 'en_attente', 'annulée'],
    default: 'en_attente'
  },
  notes: String,
  créé_à: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Maintenance', MaintenanceSchema);
