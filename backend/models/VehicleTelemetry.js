const mongoose = require('mongoose');

const vehicleTelemetrySchema = new mongoose.Schema({
  vehicleId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vehicle',
    required: true,
    index: true
  },
  sourceName: {
    type: String,
    required: true
  },
  capturedAt: {
    type: Date,
    required: true,
    index: true
  },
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
  longitude: Number
}, {
  timestamps: true
});

vehicleTelemetrySchema.index({ vehicleId: 1, capturedAt: -1 });

module.exports = mongoose.model('VehicleTelemetry', vehicleTelemetrySchema);
