const mongoose = require('mongoose');

const fuelFillupSchema = new mongoose.Schema({
  vehicleId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vehicle',
    required: true,
    index: true
  },
  occurredAt: {
    type: Date,
    required: true,
    index: true
  },
  city: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  station: {
    type: String,
    trim: true,
    maxlength: 150
  },
  fuelType: {
    type: String,
    enum: ['DIESEL'],
    default: 'DIESEL',
    required: true
  },
  liters: {
    type: Number,
    required: true,
    min: 0.01,
    max: 1000
  },
  pricePerLiter: {
    type: Number,
    required: true,
    min: 0.01,
    max: 1000
  },
  totalAmount: {
    type: Number,
    required: true,
    min: 0.01,
    max: 100000
  },
  odometerKm: {
    type: Number,
    required: true,
    min: 0,
    max: 1000000000
  },
  fullTank: {
    type: Boolean,
    default: false
  },
  source: {
    type: String,
    enum: ['ocr', 'manual'],
    default: 'manual'
  },
  consumptionLPer100Km: Number,
  baselineLPer100Km: Number,
  isAnomaly: {
    type: Boolean,
    default: false
  },
  anomalyThresholdPercent: Number,
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, { timestamps: true });

fuelFillupSchema.index({ vehicleId: 1, occurredAt: -1 });

module.exports = mongoose.model('FuelFillup', fuelFillupSchema);
