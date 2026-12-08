const mongoose = require('mongoose');

const geofenceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  latitude: {
    type: Number,
    required: true,
    min: -90,
    max: 90
  },
  longitude: {
    type: Number,
    required: true,
    min: -180,
    max: 180
  },
  radiusKm: {
    type: Number,
    required: true,
    min: 0.1,
    max: 1000
  },
  bufferKm: {
    type: Number,
    required: true,
    default: 10
  },
  isOutside: {
    type: Boolean,
    default: false
  },
  outsideSince: Date
}, { _id: false });

const monitoringSchema = new mongoose.Schema({
  speedLimitKmh: {
    type: Number,
    default: 100,
    min: 20,
    max: 200
  },
  idleAlertMinutes: {
    type: Number,
    default: 10,
    min: 1,
    max: 240
  },
  connectionAlertMinutes: {
    type: Number,
    default: 5,
    min: 1,
    max: 1440
  },
  allowedDays: {
    type: [{ type: Number, min: 0, max: 6 }],
    default: []
  },
  allowedStartTime: {
    type: String,
    default: '08:00',
    match: /^([01]\d|2[0-3]):[0-5]\d$/
  },
  allowedEndTime: {
    type: String,
    default: '18:00',
    match: /^([01]\d|2[0-3]):[0-5]\d$/
  },
  idleSince: Date,
  idleAlertSent: {
    type: Boolean,
    default: false
  },
  outsideHoursAlertSent: {
    type: Boolean,
    default: false
  }
}, { _id: false });

const vehicleSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['VOITURE_SERVICE', 'CAMION', 'PELLETEUSE'],
    default: 'VOITURE_SERVICE',
    required: true
  },
  registration_number: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  qr_code: {
    type: String,
    unique: true,
    sparse: true
  },
  status: {
    type: String,
    enum: ['ACTIF', 'MAINTENANCE', 'HORS_SERVICE'],
    default: 'ACTIF'
  },
  model: {
    type: String,
    default: 'Non spécifié'
  },
  capacity: {
    type: Number,
    default: 0
  },
  manufacturer: {
    type: String,
    default: 'Inconnu'
  },
  year: {
    type: Number,
    default: new Date().getFullYear()
  },
  wheels: {
    type: Number,
    default: 4,
    enum: [4, 6, 8, 10, 12, 14, 16, 18],
    required: true
  },
  last_maintenance: {
    type: Date,
    default: null
  },
  location: {
    latitude: { type: Number, default: 0 },
    longitude: { type: Number, default: 0 }
  },
  geofence: {
    type: geofenceSchema,
    default: undefined
  },
  monitoring: {
    type: monitoringSchema,
    default: () => ({})
  },
  iccar: {
    sourceName: String,
    status: String,
    lastConnectedAt: Date,
    speedKmh: Number,
    fuelPercent: Number,
    fuelQuantity: Number,
    fuelPrice: Number,
    distanceKm: Number,
    odometerKm: Number,
    engineOn: Boolean,
    latitude: Number,
    longitude: Number,
    lastSyncedAt: Date
  },
  created_at: {
    type: Date,
    default: Date.now
  },
  updated_at: {
    type: Date,
    default: Date.now
  }
});

vehicleSchema.index({ type: 1, status: 1 });
vehicleSchema.index({ registration_number: 1 }, { unique: true });

vehicleSchema.pre('save', function(next) {
  this.updated_at = Date.now();
  next();
});

module.exports = mongoose.model('Vehicle', vehicleSchema);
