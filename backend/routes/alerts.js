const express = require('express');
const router = express.Router();
const Alert = require('../models/Alert');

// 🔔 Alertes

// GET toutes les alertes
router.get('/', async (req, res) => {
  try {
    const { type, résolu, sévérité } = req.query;
    const filter = {};

    if (type) filter.type = type;
    if (résolu !== undefined) filter.résolu = résolu === 'true';
    if (sévérité) filter.sévérité = sévérité;

    const alerts = await Alert.find(filter)
      .populate('vehicleId', 'registration_number manufacturer model')
      .populate('driverId', 'nom prénom')
      .sort({ date_création: -1 });

    res.json(alerts);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET alertes non lues
router.get('/unread', async (req, res) => {
  try {
    const alerts = await Alert.find({ lu: false })
      .populate('vehicleId', 'registration_number')
      .sort({ date_création: -1 });

    res.json(alerts);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST créer alerte
router.post('/', async (req, res) => {
  const alert = new Alert(req.body);
  try {
    const savedAlert = await alert.save();
    if (req.io) req.io.emit('new_alert', savedAlert);
    res.status(201).json(savedAlert);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT marquer comme lu
router.put('/:id/read', async (req, res) => {
  try {
    const alert = await Alert.findByIdAndUpdate(
      req.params.id,
      { lu: true },
      { new: true }
    );
    if (!alert) return res.status(404).json({ message: 'Alerte non trouvée' });
    if (req.io) req.io.emit('alert-updated', alert);
    res.json(alert);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT résoudre alerte
router.put('/:id/resolve', async (req, res) => {
  try {
    const alert = await Alert.findByIdAndUpdate(
      req.params.id,
      {
        résolu: true,
        date_résolution: new Date(),
        action_prise: req.body.action_prise
      },
      { new: true }
    );
    if (!alert) return res.status(404).json({ message: 'Alerte non trouvée' });
    if (req.io) req.io.emit('alert-updated', alert);
    res.json(alert);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// GET alertes par véhicule
router.get('/vehicle/:vehicleId', async (req, res) => {
  try {
    const alerts = await Alert.find({ vehicleId: req.params.vehicleId })
      .sort({ date_création: -1 });

    res.json(alerts);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET statistiques alertes
router.get('/stats/summary', async (req, res) => {
  try {
    const stats = await Alert.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          non_résolues: {
            $sum: { $cond: ['$résolu', 0, 1] }
          }
        }
      }
    ]);

    const critiques = await Alert.countDocuments({
      sévérité: 'critique',
      résolu: false
    });

    res.json({ par_type: stats, alertes_critiques: critiques });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
