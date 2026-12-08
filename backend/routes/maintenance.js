const express = require('express');
const router = express.Router();
const Maintenance = require('../models/Maintenance');
const FuelConsumption = require('../models/FuelConsumption');
const PreRouteInspection = require('../models/PreRouteInspection');
const Driver = require('../models/Driver');
const Vehicle = require('../models/Vehicle');
const requireUserToken = require('../middleware/requireUserToken');
const { resolveMaintenanceAlert } = require('../services/vehicleMonitoring');

// 🔧 Maintenances

// GET toutes les maintenances
router.get('/', async (req, res) => {
  try {
    const maintenances = await Maintenance.find()
      .populate('vehicleId', 'registration_number manufacturer model')
      .sort({ date: -1 });
    res.json(maintenances);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/inspections', requireUserToken, async (req, res) => {
  try {
    const filter = {};
    if (req.query.vehicleId) filter.vehicleId = req.query.vehicleId;
    if (req.query.driverId) filter.driverId = req.query.driverId;
    const inspections = await PreRouteInspection.find(filter)
      .populate('vehicleId', 'registration_number manufacturer model')
      .populate('driverId', 'nom prénom')
      .sort({ date: -1 })
      .limit(100)
      .lean();
    return res.json(inspections);
  } catch (error) {
    console.error('Erreur de chargement des inspections:', error.message);
    return res.status(500).json({ error: 'Impossible de charger les inspections.' });
  }
});

router.post('/inspections', requireUserToken, async (req, res) => {
  const body = req.body || {};
  if (
    !/^[a-f\d]{24}$/i.test(body.vehicleId || '') ||
    !/^[a-f\d]{24}$/i.test(body.driverId || '') ||
    !['plein', 'bon', 'faible'].includes(body.carburant_level)
  ) {
    return res.status(400).json({ error: 'Voiture, conducteur et niveau de carburant sont obligatoires.' });
  }

  try {
    const [vehicle, driver] = await Promise.all([
      Vehicle.findOne({ _id: body.vehicleId, type: 'VOITURE_SERVICE' }),
      Driver.findOne({ _id: body.driverId, statut: 'actif' })
    ]);
    if (!vehicle) return res.status(404).json({ error: 'Voiture de service introuvable.' });
    if (!driver) return res.status(404).json({ error: 'Conducteur actif introuvable.' });

    const inspection = await PreRouteInspection.create({
      vehicleId: vehicle._id,
      driverId: driver._id,
      pneus: body.pneus || {},
      freins: body.freins || {},
      feux: body.feux || {},
      essuie_glace: body.essuie_glace || {},
      liquide_refroidisseur: body.liquide_refroidisseur === true,
      liquide_frein: body.liquide_frein === true,
      huile_moteur: body.huile_moteur === true,
      ceintures_sécurité: body.ceintures_sécurité === true,
      rétroviseurs: body.rétroviseurs === true,
      carburant_level: body.carburant_level,
      kilométrage: Number.isFinite(Number(body.kilométrage)) ? Number(body.kilométrage) : undefined,
      problèmes_détectés: Array.isArray(body.problèmes_détectés)
        ? body.problèmes_détectés.filter((problem) => typeof problem === 'string').slice(0, 30)
        : [],
      observations_générales: typeof body.observations_générales === 'string'
        ? body.observations_générales.slice(0, 2000)
        : '',
      statut_approbation: body.statut_approbation
    });
    const populatedInspection = await inspection.populate([
      { path: 'vehicleId', select: 'registration_number manufacturer model' },
      { path: 'driverId', select: 'nom prénom' }
    ]);
    if (req.io) req.io.emit('inspection-created', populatedInspection);
    return res.status(201).json(populatedInspection);
  } catch (error) {
    console.error('Erreur d’enregistrement de l’inspection:', error.message);
    return res.status(400).json({ error: 'Impossible d’enregistrer cette inspection.', details: error.message });
  }
});

// GET maintenances d'un véhicule
router.get('/vehicle/:vehicleId', async (req, res) => {
  try {
    const maintenances = await Maintenance.find({ vehicleId: req.params.vehicleId })
      .sort({ date: -1 });
    res.json(maintenances);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST créer maintenance
router.post('/', async (req, res) => {
  const maintenance = new Maintenance(req.body);
  try {
    const savedMaintenance = await maintenance.save();
    if (req.io) req.io.emit('maintenance-updated', savedMaintenance);
    res.status(201).json(savedMaintenance);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT mettre à jour maintenance
router.put('/:id', async (req, res) => {
  try {
    const maintenance = await Maintenance.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!maintenance) return res.status(404).json({ message: 'Maintenance non trouvée' });
    await resolveMaintenanceAlert(maintenance._id, 'Échéance d’entretien mise à jour', req.io);
    if (req.io) req.io.emit('maintenance-updated', maintenance);
    res.json(maintenance);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// DELETE maintenance
router.delete('/:id', async (req, res) => {
  try {
    const maintenance = await Maintenance.findByIdAndDelete(req.params.id);
    if (!maintenance) return res.status(404).json({ message: 'Maintenance non trouvée' });
    await resolveMaintenanceAlert(maintenance._id, 'Rappel d’entretien supprimé', req.io);
    if (req.io) req.io.emit('maintenance-updated', { _id: req.params.id });
    res.json({ message: 'Maintenance supprimée' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET stats maintenances
router.get('/stats/summary', async (req, res) => {
  try {
    const stats = await Maintenance.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          coût_total: { $sum: '$coût' },
          coût_moyen: { $avg: '$coût' }
        }
      }
    ]);
    res.json(stats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
