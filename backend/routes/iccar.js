const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const Alert = require('../models/Alert');
const IccarSyncState = require('../models/IccarSyncState');
const Vehicle = require('../models/Vehicle');
const VehicleTelemetry = require('../models/VehicleTelemetry');
const {
  evaluateTelemetryMonitoring,
  resolveRuleAlert
} = require('../services/vehicleMonitoring');
const {
  distanceBetweenCoordinatesKm,
  hasExitedGeofence
} = require('../services/geofence');

const router = express.Router();
const GEOFENCE_RULE_CODE = 'ICCAR_GEOFENCE_EXIT';
const GEOFENCE_BUFFER_KM = 10;

const normalizeVehicleKey = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toUpperCase()
  .replace(/[^A-Z0-9]/g, '');

const numericOrNull = (value) => (
  typeof value === 'number' && Number.isFinite(value) ? value : null
);

const isValidReading = (reading) => {
  const ranges = {
    speedKmh: [0, 400],
    fuelPercent: [0, 100],
    fuelQuantity: [0, 100000],
    fuelPrice: [0, 1000000],
    distanceKm: [0, 1000000000],
    odometerKm: [0, 1000000000],
    latitude: [-90, 90],
    longitude: [-180, 180]
  };

  return Object.entries(ranges).every(([key, [minimum, maximum]]) => {
    const value = reading[key];
    return value == null || (
      typeof value === 'number' &&
      Number.isFinite(value) &&
      value >= minimum &&
      value <= maximum
    );
  }) && (reading.engineOn == null || typeof reading.engineOn === 'boolean');
};

const dateOrNull = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const matchesForName = (sourceName, vehicles) => {
  const normalizedName = normalizeVehicleKey(sourceName);
  const exactMatches = vehicles.filter((vehicle) => (
    normalizeVehicleKey(vehicle.iccar?.sourceName) === normalizedName ||
    normalizeVehicleKey(vehicle.registration_number) === normalizedName
  ));

  if (exactMatches.length === 1) {
    return { vehicle: exactMatches[0], ambiguous: false };
  }
  if (exactMatches.length > 1) {
    return { vehicle: null, ambiguous: true };
  }

  const matches = vehicles
    .map((vehicle) => ({
      vehicle,
      registration: normalizeVehicleKey(vehicle.registration_number)
    }))
    .filter(({ registration }) => (
      registration.length >= 5 && normalizedName.includes(registration)
    ));

  if (matches.length === 0) return { vehicle: null, ambiguous: false };

  const longestMatch = Math.max(...matches.map(({ registration }) => registration.length));
  const bestMatches = matches.filter(({ registration }) => registration.length === longestMatch);
  return bestMatches.length === 1
    ? { vehicle: bestMatches[0].vehicle, ambiguous: false }
    : { vehicle: null, ambiguous: true };
};

const isSyncTokenValid = (providedToken, expectedToken) => {
  if (!providedToken || !expectedToken) return false;
  const provided = Buffer.from(providedToken);
  const expected = Buffer.from(expectedToken);
  return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
};

const isReadingChanged = (previous, next) => {
  const keys = [
    'status',
    'lastConnectedAt',
    'speedKmh',
    'fuelPercent',
    'fuelQuantity',
    'fuelPrice',
    'distanceKm',
    'odometerKm',
    'engineOn',
    'latitude',
    'longitude'
  ];

  const comparable = (value) => (value instanceof Date ? value.getTime() : value);
  return !previous || keys.some((key) => (
    comparable(previous[key] ?? null) !== comparable(next[key] ?? null)
  ));
};

const verifyUserToken = (req, res, next) => {
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Authentification requise' });

  try {
    jwt.verify(token, process.env.JWT_SECRET || 'secret_key_hjb');
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Jeton invalide ou expiré' });
  }
};

const resolveGeofenceAlert = async (vehicleId, action, req) => {
  const alert = await Alert.findOneAndUpdate(
    {
      vehicleId,
      ruleCode: GEOFENCE_RULE_CODE,
      résolu: false
    },
    {
      $set: {
        résolu: true,
        date_résolution: new Date(),
        action_prise: action
      }
    },
    { new: true }
  );
  if (alert && req.io) req.io.emit('alert-updated', alert);
};

const evaluateGeofence = async (vehicle, telemetry, isFresh, captureTime, req, results) => {
  const geofence = vehicle.geofence;
  if (
    !geofence ||
    !isFresh ||
    telemetry.latitude === null ||
    telemetry.longitude === null
  ) return;

  const distanceKm = distanceBetweenCoordinatesKm(
    geofence.latitude,
    geofence.longitude,
    telemetry.latitude,
    telemetry.longitude
  );
  const alertBoundaryKm = geofence.radiusKm + GEOFENCE_BUFFER_KM;

  if (hasExitedGeofence(distanceKm, geofence.radiusKm, GEOFENCE_BUFFER_KM)) {
    if (geofence.isOutside) return;

    const claimed = await Vehicle.findOneAndUpdate(
      { _id: vehicle._id, 'geofence.isOutside': { $ne: true } },
      {
        $set: {
          'geofence.isOutside': true,
          'geofence.outsideSince': captureTime
        }
      },
      { new: true }
    );
    if (!claimed) return;

    const roundedDistance = Math.round(distanceKm * 100) / 100;
    const roundedBoundary = Math.round(alertBoundaryKm * 100) / 100;
    try {
      const alert = await Alert.create({
        type: 'géofencing',
        ruleCode: GEOFENCE_RULE_CODE,
        vehicleId: vehicle._id,
        titre: `Sortie de zone autorisée : ${geofence.name}`,
        description:
          `${vehicle.registration_number} se trouve à ${roundedDistance} km du centre ` +
          `de « ${geofence.name} ». Le seuil d’alerte est ${roundedBoundary} km ` +
          `(rayon autorisé de ${geofence.radiusKm} km + marge de ${GEOFENCE_BUFFER_KM} km).`,
        sévérité: 'élevée',
        valeur_alerte: roundedDistance,
        valeur_seuil: roundedBoundary,
        localisation: {
          latitude: telemetry.latitude,
          longitude: telemetry.longitude
        }
      });
      results.alertsCreated += 1;
      if (req.io) req.io.emit('vehicle-updated', claimed);
      if (req.io) req.io.emit('new_alert', alert);
    } catch (error) {
      await Vehicle.updateOne(
        { _id: vehicle._id },
        {
          $set: { 'geofence.isOutside': false },
          $unset: { 'geofence.outsideSince': 1 }
        }
      );
      throw error;
    }
    return;
  }

  if (distanceKm <= geofence.radiusKm && geofence.isOutside) {
    await resolveGeofenceAlert(vehicle._id, 'Retour dans la zone autorisée', req);
    const updatedVehicle = await Vehicle.findByIdAndUpdate(
      vehicle._id,
      {
        $set: { 'geofence.isOutside': false },
        $unset: { 'geofence.outsideSince': 1 }
      },
      { new: true }
    );
    geofence.isOutside = false;
    if (updatedVehicle && req.io) req.io.emit('vehicle-updated', updatedVehicle);
  }
};

router.put('/geofences/:vehicleId', verifyUserToken, async (req, res) => {
  const { vehicleId } = req.params;
  const { name, latitude, longitude, radiusKm } = req.body || {};
  const centerLatitude = Number(latitude);
  const centerLongitude = Number(longitude);
  const allowedRadiusKm = Number(radiusKm);

  if (!/^[a-f\d]{24}$/i.test(vehicleId)) {
    return res.status(400).json({ error: 'Identifiant véhicule invalide.' });
  }
  if (
    (typeof latitude === 'string' && latitude.trim() === '') ||
    (typeof longitude === 'string' && longitude.trim() === '') ||
    (typeof radiusKm === 'string' && radiusKm.trim() === '') ||
    !Number.isFinite(centerLatitude) ||
    centerLatitude < -90 || centerLatitude > 90 ||
    !Number.isFinite(centerLongitude) ||
    centerLongitude < -180 || centerLongitude > 180 ||
    !Number.isFinite(allowedRadiusKm) ||
    allowedRadiusKm < 0.1 || allowedRadiusKm > 1000
  ) {
    return res.status(400).json({
      error: 'Le centre GPS doit être valide et le rayon compris entre 0,1 et 1000 km.'
    });
  }
  if (name !== undefined && (typeof name !== 'string' || name.trim().length > 100)) {
    return res.status(400).json({ error: 'Le nom de zone doit contenir 100 caractères maximum.' });
  }

  try {
    const vehicle = await Vehicle.findOneAndUpdate(
      { _id: vehicleId, type: 'VOITURE_SERVICE' },
      {
        $set: {
          geofence: {
            name: name?.trim() || 'Zone autorisée',
            latitude: centerLatitude,
            longitude: centerLongitude,
            radiusKm: allowedRadiusKm,
            bufferKm: GEOFENCE_BUFFER_KM,
            isOutside: false
          }
        }
      },
      { new: true, runValidators: true }
    );
    if (!vehicle) return res.status(404).json({ error: 'Voiture de service introuvable.' });

    await resolveGeofenceAlert(vehicle._id, 'Zone autorisée modifiée', req);
    if (req.io) req.io.emit('vehicle-updated', vehicle);
    return res.json({ vehicle, bufferKm: GEOFENCE_BUFFER_KM });
  } catch (error) {
    console.error('Erreur lors de l’enregistrement du périmètre véhicule:', error.message);
    return res.status(500).json({ error: 'Impossible d’enregistrer le périmètre de la voiture.' });
  }
});

router.delete('/geofences/:vehicleId', verifyUserToken, async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.vehicleId)) {
    return res.status(400).json({ error: 'Identifiant véhicule invalide.' });
  }

  try {
    const vehicle = await Vehicle.findOneAndUpdate(
      { _id: req.params.vehicleId, type: 'VOITURE_SERVICE' },
      { $unset: { geofence: 1 } },
      { new: true }
    );
    if (!vehicle) return res.status(404).json({ error: 'Voiture de service introuvable.' });
    await resolveGeofenceAlert(vehicle._id, 'Périmètre désactivé', req);
    if (req.io) req.io.emit('vehicle-updated', vehicle);
    return res.json({ vehicle });
  } catch (error) {
    console.error('Erreur lors de la suppression du périmètre véhicule:', error.message);
    return res.status(500).json({ error: 'Impossible de supprimer le périmètre de la voiture.' });
  }
});

router.put('/monitoring/:vehicleId', verifyUserToken, async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.vehicleId)) {
    return res.status(400).json({ error: 'Identifiant véhicule invalide.' });
  }

  const body = req.body || {};
  const speedLimitKmh = Number(body.speedLimitKmh);
  const idleAlertMinutes = Number(body.idleAlertMinutes);
  const connectionAlertMinutes = Number(body.connectionAlertMinutes);
  const allowedDays = body.allowedDays;
  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (
    !Number.isFinite(speedLimitKmh) || speedLimitKmh < 20 || speedLimitKmh > 200 ||
    !Number.isInteger(idleAlertMinutes) || idleAlertMinutes < 1 || idleAlertMinutes > 240 ||
    !Number.isInteger(connectionAlertMinutes) || connectionAlertMinutes < 1 || connectionAlertMinutes > 1440 ||
    !Array.isArray(allowedDays) ||
    allowedDays.some((day) => !Number.isInteger(day) || day < 0 || day > 6) ||
    new Set(allowedDays).size !== allowedDays.length ||
    !timePattern.test(body.allowedStartTime) ||
    !timePattern.test(body.allowedEndTime) ||
    (allowedDays.length > 0 && body.allowedStartTime === body.allowedEndTime)
  ) {
    return res.status(400).json({ error: 'Les règles de surveillance saisies sont invalides.' });
  }

  try {
    const vehicle = await Vehicle.findOneAndUpdate(
      { _id: req.params.vehicleId, type: 'VOITURE_SERVICE' },
      {
        $set: {
          'monitoring.speedLimitKmh': speedLimitKmh,
          'monitoring.idleAlertMinutes': idleAlertMinutes,
          'monitoring.connectionAlertMinutes': connectionAlertMinutes,
          'monitoring.allowedDays': allowedDays,
          'monitoring.allowedStartTime': body.allowedStartTime,
          'monitoring.allowedEndTime': body.allowedEndTime,
          'monitoring.outsideHoursAlertSent': false
        }
      },
      { new: true, runValidators: true }
    );
    if (!vehicle) return res.status(404).json({ error: 'Voiture de service introuvable.' });

    if (allowedDays.length === 0) {
      await resolveRuleAlert(vehicle._id, 'ICCAR_OUTSIDE_HOURS', 'Surveillance horaire désactivée', req.io);
    }
    if (req.io) req.io.emit('vehicle-updated', vehicle);
    return res.json({ vehicle });
  } catch (error) {
    console.error('Erreur lors de l’enregistrement des règles véhicule:', error.message);
    return res.status(500).json({ error: 'Impossible d’enregistrer les règles de surveillance.' });
  }
});

router.post('/sync', async (req, res) => {
  const expectedToken = process.env.ICCAR_SYNC_TOKEN;
  if (!expectedToken) {
    return res.status(503).json({ error: 'ICCAR_SYNC_TOKEN doit être configuré sur le serveur' });
  }
  if (!isSyncTokenValid(req.get('x-iccar-sync-token'), expectedToken)) {
    return res.status(401).json({ error: 'Jeton de synchronisation icCar invalide' });
  }

  const { readings } = req.body;
  if (!Array.isArray(readings) || readings.length === 0 || readings.length > 500) {
    return res.status(400).json({ error: 'Le lot doit contenir entre 1 et 500 mesures' });
  }
  const invalidReading = readings.find((reading) => (
    !reading ||
    typeof reading.sourceName !== 'string' ||
    reading.sourceName.length > 256 ||
    !isValidReading(reading)
  ));
  if (invalidReading) {
    return res.status(400).json({ error: 'Le lot contient une mesure icCar invalide' });
  }

  const captureTime = new Date();
  const maxSpeed = Number(process.env.ICCAR_MAX_SPEED_KMH || 100);
  const maxTelemetryAgeMinutes = Number(process.env.ICCAR_MAX_TELEMETRY_AGE_MINUTES || 15);
  if (!Number.isFinite(maxSpeed) || maxSpeed <= 0) {
    return res.status(500).json({ error: 'ICCAR_MAX_SPEED_KMH doit être un nombre positif' });
  }
  if (!Number.isFinite(maxTelemetryAgeMinutes) || maxTelemetryAgeMinutes <= 0) {
    return res.status(500).json({ error: 'ICCAR_MAX_TELEMETRY_AGE_MINUTES doit être un nombre positif' });
  }

  try {
    const vehicles = await Vehicle.find({});
    const results = {
      received: readings.length,
      imported: 0,
      unchanged: 0,
      unmatched: [],
      ambiguous: [],
      alertsCreated: 0
    };
    const updatedVehicleIds = [];
    const createdVehicleIds = new Set();

    for (const reading of readings) {
      let { vehicle, ambiguous } = matchesForName(reading.sourceName, vehicles);
      if (!vehicle) {
        if (ambiguous) {
          results.ambiguous.push(reading.sourceName);
          continue;
        }

        const sourceName = reading.sourceName.trim();
        if (!sourceName) {
          results.unmatched.push(reading.sourceName);
          continue;
        }

        vehicle = await Vehicle.create({
          type: 'VOITURE_SERVICE',
          registration_number: sourceName,
          manufacturer: 'icCar',
          model: 'Importé depuis icCar',
          iccar: { sourceName }
        });
        vehicles.push(vehicle);
        createdVehicleIds.add(vehicle._id.toString());
      }

      const telemetry = {
        status: typeof reading.status === 'string' ? reading.status.slice(0, 100) : null,
        lastConnectedAt: dateOrNull(reading.lastConnectedAt),
        speedKmh: numericOrNull(reading.speedKmh),
        fuelPercent: numericOrNull(reading.fuelPercent),
        fuelQuantity: numericOrNull(reading.fuelQuantity),
        fuelPrice: numericOrNull(reading.fuelPrice),
        distanceKm: numericOrNull(reading.distanceKm),
        odometerKm: numericOrNull(reading.odometerKm),
        engineOn: typeof reading.engineOn === 'boolean' ? reading.engineOn : null,
        latitude: numericOrNull(reading.latitude),
        longitude: numericOrNull(reading.longitude)
      };

      const previous = await VehicleTelemetry.findOne({ vehicleId: vehicle._id })
        .sort({ capturedAt: -1 });
      const changed = isReadingChanged(previous, telemetry);

      if (changed) {
        await VehicleTelemetry.create({
          vehicleId: vehicle._id,
          sourceName: reading.sourceName,
          capturedAt: captureTime,
          ...telemetry
        });
      } else {
        results.unchanged += 1;
      }

      const vehicleUpdate = {
        iccar: {
          sourceName: reading.sourceName,
          ...telemetry,
          lastSyncedAt: captureTime
        }
      };
      if (telemetry.latitude !== null && telemetry.longitude !== null) {
        vehicleUpdate.location = {
          latitude: telemetry.latitude,
          longitude: telemetry.longitude
        };
      }

      const updatedVehicle = await Vehicle.findByIdAndUpdate(vehicle._id, vehicleUpdate, {
        new: true,
        runValidators: true
      });

      if (createdVehicleIds.has(vehicle._id.toString()) && req.io) {
        req.io.emit('vehicle-added', updatedVehicle);
      }

      if (changed) {
        results.imported += 1;
        updatedVehicleIds.push(vehicle._id.toString());
      }

      const readingAge = telemetry.lastConnectedAt
        ? captureTime.getTime() - telemetry.lastConnectedAt.getTime()
        : Number.POSITIVE_INFINITY;
      const isFresh = readingAge >= -2 * 60 * 1000 &&
        readingAge <= maxTelemetryAgeMinutes * 60 * 1000;

      const monitoringAlert = await evaluateTelemetryMonitoring(
        vehicle,
        telemetry,
        captureTime,
        isFresh,
        req.io,
        maxSpeed,
        changed
      );
      results.alertsCreated += monitoringAlert;
      await evaluateGeofence(vehicle, telemetry, isFresh, captureTime, req, results);
    }

    if (req.io && updatedVehicleIds.length > 0) {
      req.io.emit('iccar-telemetry-updated', { vehicleIds: updatedVehicleIds });
    }

    await IccarSyncState.findByIdAndUpdate('iccar', {
      $set: {
        lastSyncAt: captureTime,
        imported: results.imported,
        unchanged: results.unchanged,
        unmatched: results.unmatched.length,
        ambiguous: results.ambiguous.length
      }
    }, { upsert: true, new: true, setDefaultsOnInsert: true });

    if (req.io) {
      req.io.emit('iccar-sync-completed', {
        status: 'connected',
        lastSyncAt: captureTime,
        staleAfterSeconds: Number(process.env.ICCAR_SYNC_STALE_SECONDS || 15),
        imported: results.imported,
        unchanged: results.unchanged,
        unmatched: results.unmatched.length,
        ambiguous: results.ambiguous.length
      });
    }

    return res.json(results);
  } catch (error) {
    console.error('Erreur de synchronisation icCar:', error.message);
    return res.status(500).json({ error: 'Échec de la synchronisation icCar' });
  }
});

router.get('/status', verifyUserToken, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const staleAfterSeconds = Number(process.env.ICCAR_SYNC_STALE_SECONDS || 15);
  if (!Number.isFinite(staleAfterSeconds) || staleAfterSeconds < 1) {
    return res.status(500).json({ error: 'ICCAR_SYNC_STALE_SECONDS doit être supérieur ou égal à 1' });
  }

  try {
    const syncState = await IccarSyncState.findById('iccar').lean();
    const lastSyncAt = syncState?.lastSyncAt || null;
    const status = !lastSyncAt
      ? 'waiting'
      : Date.now() - new Date(lastSyncAt).getTime() <= staleAfterSeconds * 1000
        ? 'connected'
        : 'stale';

    return res.json({
      status,
      lastSyncAt,
      staleAfterSeconds,
      imported: syncState?.imported || 0,
      unchanged: syncState?.unchanged || 0,
      unmatched: syncState?.unmatched || 0,
      ambiguous: syncState?.ambiguous || 0
    });
  } catch (error) {
    console.error('Erreur de lecture du statut icCar:', error.message);
    return res.status(500).json({ error: 'Impossible de charger le statut icCar' });
  }
});

router.get('/telemetry', verifyUserToken, async (req, res) => {
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 100, 1), 500);
  const filter = {};

  if (req.query.vehicleId) {
    if (!/^[a-f\d]{24}$/i.test(req.query.vehicleId)) {
      return res.status(400).json({ error: 'Identifiant véhicule invalide' });
    }
    filter.vehicleId = req.query.vehicleId;
  }

  try {
    const telemetry = await VehicleTelemetry.find(filter)
      .sort({ capturedAt: -1 })
      .limit(limit)
      .lean();
    return res.json(telemetry);
  } catch (error) {
    return res.status(500).json({ error: 'Impossible de charger l’historique icCar' });
  }
});

module.exports = router;
