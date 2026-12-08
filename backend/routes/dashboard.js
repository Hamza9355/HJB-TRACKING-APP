const express = require('express');
const router = express.Router();
const Alert = require('../models/Alert');
const Driver = require('../models/Driver');
const Maintenance = require('../models/Maintenance');
const Vehicle = require('../models/Vehicle');

router.get('/overview', async (req, res) => {
  try {
    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const freshSince = new Date(now.getTime() - 15 * 60 * 1000);
    const nextMonth = new Date(now);
    nextMonth.setDate(nextMonth.getDate() + 30);

    const [
      totalVehicles,
      activeVehicles,
      maintenanceVehicles,
      outOfServiceVehicles,
      trackedVehicles,
      openAlerts,
      todayAlerts,
      upcomingMaintenance,
      activeDrivers,
      recentAlerts,
    ] = await Promise.all([
      Vehicle.countDocuments(),
      Vehicle.countDocuments({ status: 'ACTIF' }),
      Vehicle.countDocuments({ status: 'MAINTENANCE' }),
      Vehicle.countDocuments({ status: 'HORS_SERVICE' }),
      Vehicle.countDocuments({ 'iccar.lastSyncedAt': { $gte: freshSince } }),
      Alert.countDocuments({ résolu: false }),
      Alert.countDocuments({ date_création: { $gte: startOfDay } }),
      Maintenance.countDocuments({
        prochaine_maintenance: { $gte: now, $lte: nextMonth },
        statut: { $ne: 'annulée' },
      }),
      Driver.countDocuments({ statut: 'actif' }),
      Alert.find({ résolu: false })
        .populate('vehicleId', 'registration_number manufacturer model')
        .sort({ date_création: -1 })
        .limit(8)
        .lean(),
    ]);

    return res.json({
      overview: {
        totalVehicles,
        activeVehicles,
        maintenanceVehicles,
        outOfServiceVehicles,
        trackedVehicles,
        openAlerts,
        todayAlerts,
        upcomingMaintenance,
        activeDrivers,
      },
      recentAlerts,
      updated: now.toISOString(),
    });
  } catch (error) {
    console.error('Erreur lors du chargement du tableau de bord:', error.message);
    return res.status(500).json({ error: 'Impossible de charger le tableau de bord' });
  }
});

module.exports = router;
