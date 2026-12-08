const express = require('express');
const jwt = require('jsonwebtoken');
const Alert = require('../models/Alert');
const FuelFillup = require('../models/FuelFillup');
const Maintenance = require('../models/Maintenance');
const Vehicle = require('../models/Vehicle');
const VehicleTelemetry = require('../models/VehicleTelemetry');

const router = express.Router();
const MAX_PERIOD_DAYS = 366;
const MAX_TELEMETRY_ROWS = 10000;
const MAX_EVENT_ROWS = 1000;

const authenticate = (req, res, next) => {
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Authentification requise.' });

  try {
    jwt.verify(token, process.env.JWT_SECRET || 'secret_key_hjb');
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Jeton invalide ou expiré.' });
  }
};

const parseDateOnly = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value
    ? null
    : date;
};

const getPeriod = (fromValue, toValue) => {
  const today = new Date().toISOString().slice(0, 10);
  const endDate = parseDateOnly(toValue || today);
  if (!endDate) return { error: 'La date de fin du rapport est invalide.' };

  const startValue = fromValue || new Date(
    endDate.getTime() - 29 * 24 * 60 * 60 * 1000
  ).toISOString().slice(0, 10);
  const startDate = parseDateOnly(startValue);
  if (!startDate) return { error: 'La date de début du rapport est invalide.' };

  const endOfDay = new Date(endDate.getTime() + 24 * 60 * 60 * 1000 - 1);
  const rangeMs = endOfDay.getTime() - startDate.getTime();
  if (rangeMs < 0) return { error: 'La date de début doit précéder la date de fin.' };
  if (rangeMs > MAX_PERIOD_DAYS * 24 * 60 * 60 * 1000) {
    return { error: `La période du rapport ne peut pas dépasser ${MAX_PERIOD_DAYS} jours.` };
  }

  return {
    startDate,
    endOfDay,
    from: startDate.toISOString().slice(0, 10),
    to: endDate.toISOString().slice(0, 10)
  };
};

const round = (value) => value == null ? null : Math.round(value * 100) / 100;

router.get('/vehicles/:vehicleId', authenticate, async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.vehicleId)) {
    return res.status(400).json({ error: 'Identifiant véhicule invalide.' });
  }

  const period = getPeriod(req.query.from, req.query.to);
  if (period.error) return res.status(400).json({ error: period.error });

  try {
    const vehicle = await Vehicle.findOne({
      _id: req.params.vehicleId,
      type: 'VOITURE_SERVICE'
    }).lean();
    if (!vehicle) return res.status(404).json({ error: 'Voiture de service introuvable.' });

    const telemetryFilter = {
      vehicleId: vehicle._id,
      capturedAt: { $gte: period.startDate, $lte: period.endOfDay }
    };
    const eventPeriod = {
      $gte: period.startDate,
      $lte: period.endOfDay
    };
    const [
      telemetryStatsRows,
      telemetryRows,
      alertCount,
      alerts,
      fillupStatsRows,
      fillups,
      maintenanceStatsRows,
      maintenances
    ] = await Promise.all([
      VehicleTelemetry.aggregate([
        { $match: telemetryFilter },
        { $sort: { capturedAt: 1 } },
        {
          $group: {
            _id: null,
            snapshotCount: { $sum: 1 },
            averageSpeedKmh: { $avg: '$speedKmh' },
            maximumSpeedKmh: { $max: '$speedKmh' },
            firstOdometerKm: { $first: '$odometerKm' },
            lastOdometerKm: { $last: '$odometerKm' }
          }
        }
      ]),
      VehicleTelemetry.find(telemetryFilter)
        .sort({ capturedAt: -1 })
        .limit(MAX_TELEMETRY_ROWS)
        .lean(),
      Alert.countDocuments({ vehicleId: vehicle._id, date_création: eventPeriod }),
      Alert.find({ vehicleId: vehicle._id, date_création: eventPeriod })
        .sort({ date_création: -1 })
        .limit(MAX_EVENT_ROWS)
        .lean(),
      FuelFillup.aggregate([
        { $match: { vehicleId: vehicle._id, occurredAt: eventPeriod } },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            totalLiters: { $sum: '$liters' },
            totalCostMad: { $sum: '$totalAmount' },
            averageConsumptionLPer100Km: { $avg: '$consumptionLPer100Km' },
            anomalyCount: { $sum: { $cond: ['$isAnomaly', 1, 0] } }
          }
        }
      ]),
      FuelFillup.find({ vehicleId: vehicle._id, occurredAt: eventPeriod })
        .sort({ occurredAt: -1 })
        .limit(MAX_EVENT_ROWS)
        .lean(),
      Maintenance.aggregate([
        { $match: { vehicleId: vehicle._id, date: eventPeriod } },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            totalCostMad: { $sum: '$coût' }
          }
        }
      ]),
      Maintenance.find({ vehicleId: vehicle._id, date: eventPeriod })
        .sort({ date: -1 })
        .limit(MAX_EVENT_ROWS)
        .lean()
    ]);

    const telemetryStats = telemetryStatsRows[0] || {};
    const fillupStats = fillupStatsRows[0] || {};
    const maintenanceStats = maintenanceStatsRows[0] || {};
    const distanceKm = Number.isFinite(telemetryStats.firstOdometerKm) &&
      Number.isFinite(telemetryStats.lastOdometerKm) &&
      telemetryStats.lastOdometerKm >= telemetryStats.firstOdometerKm
      ? round(telemetryStats.lastOdometerKm - telemetryStats.firstOdometerKm)
      : null;

    return res
      .set('Cache-Control', 'no-store')
      .json({
        vehicle: {
          _id: vehicle._id,
          registration_number: vehicle.registration_number,
          manufacturer: vehicle.manufacturer,
          model: vehicle.model
        },
        period: { from: period.from, to: period.to },
        summary: {
          distanceKm,
          averageSpeedKmh: round(telemetryStats.averageSpeedKmh),
          maximumSpeedKmh: round(telemetryStats.maximumSpeedKmh),
          telemetryCount: telemetryStats.snapshotCount || 0,
          telemetryTruncated: (telemetryStats.snapshotCount || 0) > MAX_TELEMETRY_ROWS,
          alertCount,
          alertsTruncated: alertCount > MAX_EVENT_ROWS,
          fuelLiters: round(fillupStats.totalLiters || 0),
          fuelCostMad: round(fillupStats.totalCostMad || 0),
          averageConsumptionLPer100Km: round(fillupStats.averageConsumptionLPer100Km),
          fuelAnomalyCount: fillupStats.anomalyCount || 0,
          fuelRecordCount: fillupStats.count || 0,
          fuelRecordsTruncated: (fillupStats.count || 0) > MAX_EVENT_ROWS,
          maintenanceCount: maintenanceStats.count || 0,
          maintenanceCostMad: round(maintenanceStats.totalCostMad || 0),
          maintenancesTruncated: (maintenanceStats.count || 0) > MAX_EVENT_ROWS
        },
        telemetry: telemetryRows.reverse(),
        alerts,
        fillups,
        maintenances
      });
  } catch (error) {
    console.error('Erreur de génération du rapport véhicule:', error.message);
    return res.status(500).json({ error: 'Impossible de générer le rapport de cette voiture.' });
  }
});

module.exports = router;
