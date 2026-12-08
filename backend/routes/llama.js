const express = require('express');
const router = express.Router();
const llamaService = require('../services/llamaService');
const Vehicle = require('../models/Vehicle');

/**
 * Routes pour chat et rapports intelligents avec Llama
 */

// POST Chat - Message unique
router.post('/chat', async (req, res) => {
  try {
    const { message, context } = req.body;

    if (!message || message.trim().length === 0) {
      return res.status(400).json({ error: 'Message vide' });
    }

    const result = await llamaService.chat(message, context || {});

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET Générer rapport maintenance véhicule
router.get('/report/maintenance/:vehicleId', async (req, res) => {
  try {
    const vehicle = await Vehicle.findById(req.params.vehicleId);
    if (!vehicle) {
      return res.status(404).json({ error: 'Véhicule non trouvé' });
    }

    const Maintenance = require('../models/Maintenance');
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const maintenances = await Maintenance.find({
      vehicleId: req.params.vehicleId,
      date: { $gte: thirtyDaysAgo }
    }).sort({ date: -1 });

    const report = await llamaService.generateMaintenanceReport(vehicle, maintenances);

    res.json(report);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
