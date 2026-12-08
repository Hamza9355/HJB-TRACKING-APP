const express = require('express');
const router = express.Router();
const Driver = require('../models/Driver');

// 👥 Gestion Chauffeurs

// GET tous les chauffeurs
router.get('/', async (req, res) => {
  try {
    const drivers = await Driver.find()
      .populate('véhicules_assignés', 'immatriculation marque modèle')
      .sort({ nom: 1 });

    res.json(drivers);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET un chauffeur
router.get('/:id', async (req, res) => {
  try {
    const driver = await Driver.findById(req.params.id)
      .populate('véhicules_assignés');

    if (!driver) return res.status(404).json({ message: 'Chauffeur non trouvé' });
    res.json(driver);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST créer chauffeur
router.post('/', async (req, res) => {
  const driver = new Driver(req.body);
  try {
    const savedDriver = await driver.save();
    res.status(201).json(savedDriver);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT mettre à jour chauffeur
router.put('/:id', async (req, res) => {
  try {
    const driver = await Driver.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    ).populate('véhicules_assignés');

    res.json(driver);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT ajouter infraction
router.put('/:id/infractions', async (req, res) => {
  try {
    const driver = await Driver.findByIdAndUpdate(
      req.params.id,
      {
        $push: { infractions: req.body },
        $inc: { 'score_sécurité': -5 } // Réduire le score
      },
      { new: true }
    );

    res.json(driver);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT ajouter formation
router.put('/:id/formations', async (req, res) => {
  try {
    const driver = await Driver.findByIdAndUpdate(
      req.params.id,
      { $push: { formations: req.body } },
      { new: true }
    );

    res.json(driver);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// GET évaluation chauffeur
router.get('/:id/évaluation', async (req, res) => {
  try {
    const driver = await Driver.findById(req.params.id);

    const évaluation = {
      nom: driver.nom,
      score_sécurité: driver.score_sécurité,
      note_client: driver.note_client,
      infractions_count: driver.infractions.length,
      infractions_récentes: driver.infractions.slice(-5),
      formations_à_jour: driver.formations.filter(f =>
        new Date(f.date) > new Date(Date.now() - 365*24*60*60*1000)
      ).length,
      permis_valide: new Date(driver.date_expiration_permis) > new Date(),
      statut_général: driver.score_sécurité > 90 ? 'excellent' :
                       driver.score_sécurité > 75 ? 'bon' :
                       driver.score_sécurité > 60 ? 'acceptable' : 'à_améliorer'
    };

    res.json(évaluation);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET statistiques chauffeurs
router.get('/stats/summary', async (req, res) => {
  try {
    const total = await Driver.countDocuments();
    const actifs = await Driver.countDocuments({ statut: 'actif' });
    const score_moyen = await Driver.aggregate([
      { $group: { _id: null, avg_score: { $avg: '$score_sécurité' } } }
    ]);

    res.json({
      total,
      actifs,
      inactifs: total - actifs,
      score_moyen: score_moyen[0]?.avg_score || 0
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// DELETE chauffeur
router.delete('/:id', async (req, res) => {
  try {
    await Driver.findByIdAndDelete(req.params.id);
    res.json({ message: 'Chauffeur supprimé' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
