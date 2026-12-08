const Alert = require('../models/Alert');
const Maintenance = require('../models/Maintenance');
const Vehicle = require('../models/Vehicle');
const {
  isIdleThresholdReached,
  isMaintenanceDue,
  isWithinAllowedHours
} = require('./vehicleMonitoringRules');

const OFFLINE_RULE_CODE = 'ICCAR_OFFLINE';
const IDLE_RULE_CODE = 'ICCAR_IDLE';
const OUTSIDE_HOURS_RULE_CODE = 'ICCAR_OUTSIDE_HOURS';

const createAlertOnce = async (alertData, io) => {
  const alertFilter = {
    vehicleId: alertData.vehicleId,
    ruleCode: alertData.ruleCode,
    résolu: false
  };
  if (!alertData.ruleCode) delete alertFilter.ruleCode;
  const exists = await Alert.exists(alertFilter);
  if (exists) return null;

  const alert = await Alert.create(alertData);
  if (io) io.emit('new_alert', alert);
  return alert;
};

const resolveRuleAlert = async (vehicleId, ruleCode, action, io) => {
  const alert = await Alert.findOneAndUpdate(
    { vehicleId, ruleCode, résolu: false },
    {
      $set: {
        résolu: true,
        date_résolution: new Date(),
        action_prise: action
      }
    },
    { new: true }
  );
  if (alert && io) io.emit('alert-updated', alert);
  return alert;
};

const evaluateTelemetryMonitoring = async (
  vehicle,
  telemetry,
  capturedAt,
  isFresh,
  io,
  defaultSpeedLimitKmh = 100,
  isChanged = true
) => {
  if (!isFresh) return;

  let alertsCreated = 0;
  const monitoring = vehicle.monitoring || {};
  const speedLimitKmh = monitoring.speedLimitKmh || defaultSpeedLimitKmh;
  const allowedHours = isWithinAllowedHours(capturedAt, monitoring);
  const isDriving = Number.isFinite(telemetry.speedKmh) && telemetry.speedKmh > 0;

  if (allowedHours === false && isDriving) {
    if (!monitoring.outsideHoursAlertSent) {
      const alert = await createAlertOnce({
        type: 'sécurité',
        ruleCode: OUTSIDE_HOURS_RULE_CODE,
        vehicleId: vehicle._id,
        titre: 'Utilisation hors horaires autorisés',
        description: `${vehicle.registration_number} roule en dehors des horaires autorisés configurés.`,
        sévérité: 'moyenne',
        valeur_alerte: telemetry.speedKmh,
        valeur_seuil: 'Horaires autorisés configurés',
        localisation: {
          latitude: telemetry.latitude,
          longitude: telemetry.longitude
        }
      }, io);
      await Vehicle.updateOne(
        { _id: vehicle._id },
        { $set: { 'monitoring.outsideHoursAlertSent': true } }
      );
      monitoring.outsideHoursAlertSent = true;
      if (alert) alertsCreated += 1;
    }
  } else if (allowedHours !== null || !isDriving) {
    await resolveRuleAlert(vehicle._id, OUTSIDE_HOURS_RULE_CODE, 'Fin du trajet hors horaires', io);
    if (monitoring.outsideHoursAlertSent) {
      await Vehicle.updateOne(
        { _id: vehicle._id },
        { $set: { 'monitoring.outsideHoursAlertSent': false } }
      );
      monitoring.outsideHoursAlertSent = false;
    }
  }

  const isIdle = telemetry.engineOn === true &&
    Number.isFinite(telemetry.speedKmh) &&
    telemetry.speedKmh <= 0;
  const isKnownMovingOrOff = telemetry.engineOn === false ||
    (Number.isFinite(telemetry.speedKmh) && telemetry.speedKmh > 0);

  if (isIdle) {
    let idleSince = monitoring.idleSince ? new Date(monitoring.idleSince) : null;
    if (!idleSince) {
      idleSince = capturedAt;
      await Vehicle.updateOne(
        { _id: vehicle._id },
        { $set: { 'monitoring.idleSince': idleSince, 'monitoring.idleAlertSent': false } }
      );
      monitoring.idleSince = idleSince;
      monitoring.idleAlertSent = false;
    }

    const idleMinutes = Math.floor((capturedAt.getTime() - idleSince.getTime()) / 60000);
    const idleAlertMinutes = monitoring.idleAlertMinutes || 10;
    if (isIdleThresholdReached(idleSince, capturedAt, idleAlertMinutes) && !monitoring.idleAlertSent) {
      const alert = await createAlertOnce({
        type: 'sécurité',
        ruleCode: IDLE_RULE_CODE,
        vehicleId: vehicle._id,
        titre: 'Moteur au ralenti prolongé',
        description: `${vehicle.registration_number} reste à l’arrêt moteur allumé depuis ${idleMinutes} minutes.`,
        sévérité: 'basse',
        valeur_alerte: idleMinutes,
        valeur_seuil: idleAlertMinutes,
        localisation: {
          latitude: telemetry.latitude,
          longitude: telemetry.longitude
        }
      }, io);
      await Vehicle.updateOne(
        { _id: vehicle._id },
        { $set: { 'monitoring.idleAlertSent': true } }
      );
      monitoring.idleAlertSent = true;
      if (alert) alertsCreated += 1;
    }
  } else if (isKnownMovingOrOff) {
    await resolveRuleAlert(vehicle._id, IDLE_RULE_CODE, 'Le véhicule roule ou le moteur est arrêté', io);
    await Vehicle.updateOne(
      { _id: vehicle._id },
      {
        $unset: { 'monitoring.idleSince': 1 },
        $set: { 'monitoring.idleAlertSent': false }
      }
    );
    monitoring.idleSince = undefined;
    monitoring.idleAlertSent = false;
  }

  if (isChanged && isDriving && telemetry.speedKmh > speedLimitKmh) {
    const alert = await createAlertOnce({
      type: 'vitesse',
      ruleCode: 'ICCAR_SPEED_LIMIT',
      vehicleId: vehicle._id,
      titre: `Vitesse supérieure à ${speedLimitKmh} km/h`,
      description: `${vehicle.registration_number} a été mesuré à ${telemetry.speedKmh} km/h sur icCar.`,
      sévérité: telemetry.speedKmh >= speedLimitKmh * 1.25 ? 'élevée' : 'moyenne',
      valeur_alerte: telemetry.speedKmh,
      valeur_seuil: speedLimitKmh,
      localisation: {
        latitude: telemetry.latitude,
        longitude: telemetry.longitude
      }
    }, io);
    if (alert) alertsCreated += 1;
  }

  return alertsCreated;
};

const evaluateFleetMonitoring = async (io, now = new Date()) => {
  const vehicles = await Vehicle.find({ type: 'VOITURE_SERVICE' }).lean();
  for (const vehicle of vehicles) {
    const monitoring = vehicle.monitoring || {};
    const lastConnectedAt = vehicle.iccar?.lastConnectedAt
      ? new Date(vehicle.iccar.lastConnectedAt)
      : null;
    const offlineMinutes = monitoring.connectionAlertMinutes || 5;

    if (lastConnectedAt && now.getTime() - lastConnectedAt.getTime() >= offlineMinutes * 60000) {
      const minutesDisconnected = Math.floor((now.getTime() - lastConnectedAt.getTime()) / 60000);
      await createAlertOnce({
        type: 'sécurité',
        ruleCode: OFFLINE_RULE_CODE,
        vehicleId: vehicle._id,
        titre: 'Véhicule sans connexion icCar',
        description: `${vehicle.registration_number} n’a pas transmis de nouvelle connexion icCar depuis ${minutesDisconnected} minutes.`,
        sévérité: 'élevée',
        valeur_alerte: minutesDisconnected,
        valeur_seuil: offlineMinutes
      }, io);
    } else if (lastConnectedAt) {
      await resolveRuleAlert(vehicle._id, OFFLINE_RULE_CODE, 'Connexion icCar rétablie', io);
    }

    const pendingMaintenance = await Maintenance.find({
      vehicleId: vehicle._id,
      statut: 'en_attente'
    }).lean();
    for (const maintenance of pendingMaintenance) {
      if (!isMaintenanceDue(maintenance, vehicle.iccar?.odometerKm, now)) continue;
      const ruleCode = `MAINTENANCE_DUE_${maintenance._id}`;
      const byOdometer = Number.isFinite(maintenance.prochain_kilométrage) &&
        Number.isFinite(vehicle.iccar?.odometerKm) &&
        vehicle.iccar.odometerKm >= maintenance.prochain_kilométrage;
      await createAlertOnce({
        type: 'maintenance',
        ruleCode,
        vehicleId: vehicle._id,
        titre: `Entretien à effectuer : ${maintenance.type}`,
        description: `${vehicle.registration_number} a atteint une échéance d’entretien${maintenance.description ? ` (${maintenance.description})` : ''}.`,
        sévérité: 'moyenne',
        valeur_alerte: byOdometer ? vehicle.iccar.odometerKm : now.toISOString(),
        valeur_seuil: byOdometer
          ? maintenance.prochain_kilométrage
          : maintenance.prochaine_maintenance.toISOString()
      }, io);
    }
  }
};

const resolveMaintenanceAlert = async (maintenanceId, action, io) => {
  const ruleCode = `MAINTENANCE_DUE_${maintenanceId}`;
  const alert = await Alert.findOneAndUpdate(
    { ruleCode, résolu: false },
    {
      $set: {
        résolu: true,
        date_résolution: new Date(),
        action_prise: action
      }
    },
    { new: true }
  );
  if (alert && io) io.emit('alert-updated', alert);
};

module.exports = {
  evaluateFleetMonitoring,
  evaluateTelemetryMonitoring,
  resolveMaintenanceAlert,
  resolveRuleAlert
};
