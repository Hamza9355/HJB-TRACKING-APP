const express = require('express');
const router = express.Router();
const Route = require('../models/Route');

// 🛣️ Gestion Routes/Trajets

// GET toutes les routes
router.get('/', async (req, res) => {
  try {
    const { statut } = req.query;
    const filter = {};
    if (statut) filter.statut = statut;

    const routes = await Route.find(filter)
      .populate('vehicleId', 'registration_number manufacturer model')
      .populate('driverId', 'nom prénom')
      .sort({ date_début: -1 });

    res.json(routes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET une route
router.get('/:id', async (req, res) => {
  try {
    const route = await Route.findById(req.params.id)
      .populate('vehicleId')
      .populate('driverId')
      .populate('sessionId');

    if (!route) return res.status(404).json({ message: 'Route non trouvée' });
    res.json(route);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST créer route
router.post('/', async (req, res) => {
  const route = new Route(req.body);
  try {
    const savedRoute = await route.save();
    if (req.io) req.io.emit('route-updated', savedRoute);
    res.status(201).json(savedRoute);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT mettre à jour route
router.put('/:id', async (req, res) => {
  try {
    // Calculer performance score
    if (req.body.performance_score === undefined && req.body.vitesse_max !== undefined) {
      const score = Math.max(0, 100 - (req.body.vitesse_max - 90) * 2);
      req.body.performance_score = score;
    }

    const route = await Route.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!route) return res.status(404).json({ message: 'Route non trouvée' });
    if (req.io) req.io.emit('route-updated', route);
    res.json(route);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT ajouter waypoint
router.put('/:id/waypoints', async (req, res) => {
  try {
    const route = await Route.findByIdAndUpdate(
      req.params.id,
      { $push: { waypoints: req.body } },
      { new: true }
    );

    res.json(route);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT enregistrer dépassement vitesse
router.put('/:id/dépassements', async (req, res) => {
  try {
    const route = await Route.findByIdAndUpdate(
      req.params.id,
      { $push: { dépassements_vitesse: req.body } },
      { new: true }
    );

    res.json(route);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// GET routes d'un véhicule
router.get('/vehicle/:vehicleId', async (req, res) => {
  try {
    const routes = await Route.find({ vehicleId: req.params.vehicleId })
      .sort({ date_début: -1 });

    res.json(routes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET routes d'un chauffeur
router.get('/driver/:driverId', async (req, res) => {
  try {
    const routes = await Route.find({ driverId: req.params.driverId })
      .sort({ date_début: -1 });

    res.json(routes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET analyse performance
router.get('/:id/analyse', async (req, res) => {
  try {
    const route = await Route.findById(req.params.id);

    const analyse = {
      distance_totale: route.distance_totale,
      durée_totale: route.durée_totale,
      vitesse_moyenne: route.vitesse_moyenne,
      vitesse_max: route.vitesse_max,
      dépassements_vitesse: route.dépassements_vitesse.length,
      carburant_consommé: route.carburant_prévu - route.carburant_réel,
      efficacité_carburant: ((route.carburant_réel / route.distance_totale) * 100).toFixed(2),
      performance_score: route.performance_score,
      statut_sécurité: route.dépassements_vitesse.length > 3 ? 'risqué' : 'bon'
    };

    res.json(analyse);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET statistiques routes
router.get('/stats/summary', async (req, res) => {
  try {
    const stats = await Route.aggregate([
      {
        $facet: {
          total_distance: [
            { $match: { statut: 'complétée' } },
            { $group: { _id: null, total: { $sum: '$distance_totale' } } }
          ],
          routes_complétées: [
            { $match: { statut: 'complétée' } },
            { $count: 'count' }
          ],
          vitesse_moyenne: [
            { $group: { _id: null, avg: { $avg: '$vitesse_moyenne' } } }
          ]
        }
      }
    ]);

    res.json(stats[0]);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
