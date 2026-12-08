const express = require('express');
const router = express.Router();
const LoadingSession = require('../models/LoadingSession');
const Vehicle = require('../models/Vehicle');
const Maintenance = require('../models/Maintenance');
const FuelConsumption = require('../models/FuelConsumption');

// 📊 Analyse intelligente des données pour optimisation pertes/gains

// GET Analyse générale des performances
router.get('/performance-overview', async (req, res) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const sessions = await LoadingSession.find({
      created_at: { $gte: thirtyDaysAgo }
    });

    const vehicles = await Vehicle.find({ type: 'CAMION' });

    // Calcul des métriques
    const totalSessions = sessions.length;
    const totalWeight = sessions.reduce((sum, s) => sum + (s.total_weight_truck_arrival || 0), 0);
    const alertSessions = sessions.filter(s => s.alert_status !== 'OK').length;
    const weightLosses = sessions.reduce((sum, s) => sum + (s.weight_gap_transit || 0), 0);

    // Perte moyenne
    const avgWeightLoss = totalSessions > 0 ? weightLosses / totalSessions : 0;

    // Efficacité (sessions sans alerte)
    const efficiency = totalSessions > 0 ? ((totalSessions - alertSessions) / totalSessions * 100) : 0;

    res.json({
      period: 'last_30_days',
      totalSessions,
      totalWeight: Math.round(totalWeight),
      alertCount: alertSessions,
      efficiency: Math.round(efficiency * 100) / 100,
      avgWeightLoss: Math.round(avgWeightLoss * 100) / 100,
      estimatedGains: Math.round(totalWeight * 0.02), // 2% profit margin exemple
      recommendation: generateRecommendation(efficiency, avgWeightLoss, alertSessions)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET Analyse véhicule spécifique
router.get('/vehicle/:vehicleId', async (req, res) => {
  try {
    const vehicle = await Vehicle.findById(req.params.vehicleId);
    if (!vehicle) return res.status(404).json({ error: 'Véhicule non trouvé' });

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const sessions = vehicle.type === 'CAMION'
      ? await LoadingSession.find({
          truck_id: req.params.vehicleId,
          created_at: { $gte: thirtyDaysAgo }
        })
      : await LoadingSession.find({
          excavator_id: req.params.vehicleId,
          created_at: { $gte: thirtyDaysAgo }
        });

    const maintenances = await Maintenance.find({
      vehicleId: req.params.vehicleId,
      date: { $gte: thirtyDaysAgo }
    });

    const fuels = await FuelConsumption.find({
      vehicleId: req.params.vehicleId,
      date: { $gte: thirtyDaysAgo }
    });

    const totalDistance = sessions.reduce((sum, s) => sum + (s.distance_km || 0), 0);
    const avgFuelConsumption = fuels.length > 0
      ? fuels.reduce((sum, f) => sum + f.consumption, 0) / fuels.length
      : 0;

    const maintenanceCosts = maintenances.reduce((sum, m) => sum + (m.coût || 0), 0);

    res.json({
      vehicle: {
        id: vehicle._id,
        name: vehicle.registration_number,
        type: vehicle.type,
        model: vehicle.model,
        status: vehicle.status
      },
      performance: {
        totalSessions: sessions.length,
        totalWeight: Math.round(sessions.reduce((sum, s) => sum + (s.total_weight_truck_arrival || 0), 0)),
        averageFuelConsumption: Math.round(avgFuelConsumption * 100) / 100,
        totalDistance,
        maintenanceCosts
      },
      alerts: sessions.filter(s => s.alert_status !== 'OK').length,
      recommendations: generateVehicleRecommendations(vehicle, sessions, maintenances)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET Détection d'anomalies
router.get('/anomalies', async (req, res) => {
  try {
    const sessions = await LoadingSession.find({ alert_status: { $ne: 'OK' } })
      .sort({ created_at: -1 })
      .limit(20);

    const anomalies = sessions.map(session => ({
      sessionId: session._id,
      type: session.alert_status,
      weightGap: session.alert_status === 'WARNING_LOAD'
        ? session.weight_gap_loading
        : session.weight_gap_transit,
      severity: session.weight_gap_loading > 100 || session.weight_gap_transit > 100 ? 'HIGH' : 'MEDIUM',
      date: session.created_at,
      potentialLoss: calculatePotentialLoss(session)
    }));

    res.json({
      total: anomalies.length,
      anomalies,
      totalPotentialLoss: Math.round(anomalies.reduce((sum, a) => sum + a.potentialLoss, 0))
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET Optimisation gains
router.get('/profit-optimization', async (req, res) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const sessions = await LoadingSession.find({
      created_at: { $gte: thirtyDaysAgo }
    }).populate('truck_id excavator_id');

    const vehicles = await Vehicle.find();
    const maintenances = await Maintenance.find({ date: { $gte: thirtyDaysAgo } });

    // Calcul des gains potentiels
    const potentialWeightGain = Math.round(sessions.reduce((sum, s) => {
      const gap = (s.weight_gap_transit || 0) + (s.weight_gap_loading || 0);
      return sum + gap;
    }, 0) * 0.015); // Récupération estimée à 1.5% des pertes

    const maintenanceSavings = Math.round(maintenances.length * 500); // Estimation

    const recommendations = [
      {
        priority: 'HIGH',
        title: 'Réduire les pertes de poids',
        impact: `${potentialWeightGain}€ potentiels`,
        action: 'Améliorer le process de chargement et vérifier les fuites'
      },
      {
        priority: 'MEDIUM',
        title: 'Optimiser la maintenance préventive',
        impact: `${maintenanceSavings}€ estimés`,
        action: 'Planifier maintenance avant défaillances'
      },
      {
        priority: 'LOW',
        title: 'Analyser consommation carburant',
        impact: '10-15% d\'économie possible',
        action: 'Former conducteurs à éco-conduite'
      }
    ];

    res.json({
      potentialWeightGain,
      maintenanceSavings,
      totalPotentialGain: potentialWeightGain + maintenanceSavings,
      recommendations
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Fonctions utilitaires
function generateRecommendation(efficiency, avgWeightLoss, alertCount) {
  if (efficiency < 70) {
    return '⚠️ Efficacité faible. Vérifier les anomalies de poids.';
  } else if (avgWeightLoss > 50) {
    return '🚨 Perte moyenne élevée. Investiguer les fuites ou vols.';
  } else if (alertCount > 5) {
    return '📊 Nombre d\'alertes élevé. Améliorer le contrôle qualité.';
  }
  return '✅ Performance normale. Continuer à surveiller.';
}

function generateVehicleRecommendations(vehicle, sessions, maintenances) {
  const recommendations = [];

  const avgSessionTime = sessions.length > 0
    ? sessions.reduce((sum, s) => sum + (s.end_time - s.start_time || 0), 0) / sessions.length / 1000 / 60
    : 0;

  if (avgSessionTime > 120) {
    recommendations.push('Réduire le temps moyen de session');
  }

  const maintenanceInterval = 30; // jours
  const lastMaintenance = maintenances.length > 0
    ? new Date(maintenances[0].date)
    : new Date(vehicle.last_maintenance);

  const daysSinceMaintenance = (new Date() - lastMaintenance) / (1000 * 60 * 60 * 24);

  if (daysSinceMaintenance > maintenanceInterval) {
    recommendations.push('Planifier maintenance immédiate');
  }

  if (sessions.filter(s => s.alert_status !== 'OK').length / sessions.length > 0.3) {
    recommendations.push('Vérifier pour anomalies systématiques');
  }

  return recommendations;
}

function calculatePotentialLoss(session) {
  const weightLoss = (session.weight_gap_loading || 0) + (session.weight_gap_transit || 0);
  return Math.round(weightLoss * 0.02); // 2€/kg estimé
}

module.exports = router;
