const mongoose = require('mongoose');

const fuelPriceSchema = new mongoose.Schema({
  cityKey: {
    type: String,
    required: true
  },
  city: {
    type: String,
    required: true,
    trim: true
  },
  fuelType: {
    type: String,
    enum: ['DIESEL'],
    default: 'DIESEL',
    required: true
  },
  pricePerLiter: {
    type: Number,
    required: true,
    min: 0.01,
    max: 1000
  },
  source: {
    type: String,
    enum: ['national-public-source', 'station-receipt'],
    required: true
  },
  sourceName: String,
  sourceUrl: String,
  station: String,
  asOfDate: {
    type: Date,
    required: true
  },
  fetchedAt: {
    type: Date,
    required: true
  }
}, { timestamps: true });

fuelPriceSchema.index({ fuelType: 1, cityKey: 1 }, { unique: true });

module.exports = mongoose.model('FuelPrice', fuelPriceSchema);
