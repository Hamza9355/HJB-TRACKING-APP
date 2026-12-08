const express = require('express');
const router = express.Router();
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');

// ==================== UTILISATEURS ====================

// GET - Tous les utilisateurs
router.get('/users', async (req, res) => {
  try {
    const users = await User.find({}, { password: 0 }).sort({ created_at: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET - Un utilisateur
router.get('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id, { password: 0 });
    if (!user) return res.status(404).json({ error: 'Utilisateur non trouvé' });
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST - Créer utilisateur
router.post('/users', async (req, res) => {
  try {
    const { firstName, lastName, email, phone, role, status } = req.body;

    // Vérifier email unique
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ error: 'Email déjà utilisé' });
    }

    const newUser = new User({
      firstName,
      lastName,
      email,
      phone,
      role: role || 'USER',
      status: status || 'ACTIF',
      password: require('bcryptjs').hashSync('DefaultPassword123!', 10)
    });

    await newUser.save();

    // Log activité
    await ActivityLog.create({
      type: 'CREATE',
      user: req.user?.email || 'admin',
      resource: 'User',
      description: `Utilisateur créé: ${email}`,
      status: 'OK'
    });

    res.status(201).json({ message: 'Utilisateur créé avec succès', user: newUser });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT - Mettre à jour utilisateur
router.put('/users/:id', async (req, res) => {
  try {
    const { firstName, lastName, email, phone, role, status } = req.body;

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { firstName, lastName, email, phone, role, status, updated_at: new Date() },
      { new: true }
    );

    if (!user) return res.status(404).json({ error: 'Utilisateur non trouvé' });

    // Log activité
    await ActivityLog.create({
      type: 'UPDATE',
      user: req.user?.email || 'admin',
      resource: 'User',
      description: `Utilisateur modifié: ${email}`,
      status: 'OK'
    });

    res.json({ message: 'Utilisateur mis à jour', user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE - Supprimer utilisateur
router.delete('/users/:id', async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ error: 'Utilisateur non trouvé' });

    // Log activité
    await ActivityLog.create({
      type: 'DELETE',
      user: req.user?.email || 'admin',
      resource: 'User',
      description: `Utilisateur supprimé: ${user.email}`,
      status: 'OK'
    });

    res.json({ message: 'Utilisateur supprimé' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==================== ACTIVITÉS ====================

// GET - Tous les journaux d'activité
router.get('/activities', async (req, res) => {
  try {
    const { type, user, dateFrom, dateTo } = req.query;

    let filter = {};
    if (type) filter.type = type;
    if (user) filter.user = { $regex: user, $options: 'i' };
    if (dateFrom || dateTo) {
      filter.timestamp = {};
      if (dateFrom) filter.timestamp.$gte = new Date(dateFrom);
      if (dateTo) filter.timestamp.$lte = new Date(dateTo);
    }

    const activities = await ActivityLog.find(filter).sort({ timestamp: -1 }).limit(500);
    res.json(activities);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE - Nettoyer anciennes activités
router.delete('/activities/cleanup/old', async (req, res) => {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const result = await ActivityLog.deleteMany({ timestamp: { $lt: thirtyDaysAgo } });
    res.json({ message: `${result.deletedCount} anciennes activités supprimées` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==================== CONFIGURATION ====================

// GET - Configuration actuelle
router.get('/config', async (req, res) => {
  try {
    const config = {
      appName: 'SFED-TRAKING',
      appVersion: '3.0.0',
      maintenanceMode: false,
      maxLoginAttempts: 5,
      sessionTimeout: 30,
      emailNotifications: true,
      smsNotifications: false,
      alertThreshold: 50,
      backupDaily: true,
      backupTime: '02:00',
      apiRateLimit: 1000,
      language: 'fr'
    };
    res.json(config);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST - Sauvegarder configuration
router.post('/config', async (req, res) => {
  try {
    // Ici, vous pouvez sauvegarder dans une collection Config
    const config = req.body;

    // Log activité
    await ActivityLog.create({
      type: 'UPDATE',
      user: req.user?.email || 'admin',
      resource: 'Configuration',
      description: 'Configuration système mise à jour',
      status: 'OK'
    });

    res.json({ message: 'Configuration sauvegardée avec succès', config });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==================== RAPPORTS ====================

// GET - Rapport d'activité
router.get('/reports/activity', async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;

    let filter = {};
    if (dateFrom || dateTo) {
      filter.timestamp = {};
      if (dateFrom) filter.timestamp.$gte = new Date(dateFrom);
      if (dateTo) filter.timestamp.$lte = new Date(dateTo);
    }

    const activities = await ActivityLog.find(filter).sort({ timestamp: -1 });

    // Statistiques
    const stats = {
      total: activities.length,
      byType: {},
      byUser: {},
      byStatus: {}
    };

    activities.forEach(act => {
      stats.byType[act.type] = (stats.byType[act.type] || 0) + 1;
      stats.byUser[act.user] = (stats.byUser[act.user] || 0) + 1;
      stats.byStatus[act.status] = (stats.byStatus[act.status] || 0) + 1;
    });

    res.json({
      title: 'Rapport d\'Activité Système',
      generatedAt: new Date(),
      period: `${dateFrom} au ${dateTo}`,
      statistics: stats,
      data: activities
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET - Rapport utilisateurs
router.get('/reports/users', async (req, res) => {
  try {
    const users = await User.find({}, { password: 0 });

    const stats = {
      total: users.length,
      byRole: { ADMIN: 0, SUPERVISOR: 0, USER: 0 },
      byStatus: { ACTIF: 0, INACTIF: 0, SUSPENDU: 0 }
    };

    users.forEach(user => {
      stats.byRole[user.role] = (stats.byRole[user.role] || 0) + 1;
      stats.byStatus[user.status] = (stats.byStatus[user.status] || 0) + 1;
    });

    res.json({
      title: 'Rapport Utilisateurs',
      generatedAt: new Date(),
      statistics: stats,
      data: users
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET - Rapport système
router.get('/reports/system', async (req, res) => {
  try {
    const userCount = await User.countDocuments();
    const activityCount = await ActivityLog.countDocuments();

    // Données pour les graphiques
    const activityByDay = {};
    const activities = await ActivityLog.find({}).sort({ timestamp: -1 }).limit(1000);

    activities.forEach(act => {
      const day = new Date(act.timestamp).toLocaleDateString('fr-FR');
      activityByDay[day] = (activityByDay[day] || 0) + 1;
    });

    res.json({
      title: 'Rapport Système',
      generatedAt: new Date(),
      summary: {
        totalUsers: userCount,
        totalActivities: activityCount,
        activeUsers: await User.countDocuments({ status: 'ACTIF' }),
        admins: await User.countDocuments({ role: 'ADMIN' })
      },
      activityByDay
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==================== EXPORT ====================

// GET - Exporter utilisateurs en CSV
router.get('/export/users/csv', async (req, res) => {
  try {
    const users = await User.find({}, { password: 0 });

    // Créer CSV
    const csv = [
      ['ID', 'Prénom', 'Nom', 'Email', 'Rôle', 'Statut', 'Date Création'].join(','),
      ...users.map(u => [
        u._id,
        u.firstName,
        u.lastName,
        u.email,
        u.role,
        u.status,
        new Date(u.created_at).toLocaleDateString('fr-FR')
      ].join(','))
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=utilisateurs.csv');
    res.send(csv);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET - Exporter activités en CSV
router.get('/export/activities/csv', async (req, res) => {
  try {
    const activities = await ActivityLog.find({}).sort({ timestamp: -1 }).limit(1000);

    // Créer CSV
    const csv = [
      ['Type', 'Utilisateur', 'Ressource', 'Description', 'Statut', 'Date/Heure'].join(','),
      ...activities.map(a => [
        a.type,
        a.user,
        a.resource,
        a.description,
        a.status,
        new Date(a.timestamp).toLocaleString('fr-FR')
      ].join(','))
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=activites.csv');
    res.send(csv);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==================== STATISTIQUES ====================

// GET - Dashboard admin
router.get('/dashboard', async (req, res) => {
  try {
    const [totalUsers, activeUsers, totalActivities, admins] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ status: 'ACTIF' }),
      ActivityLog.countDocuments(),
      User.countDocuments({ role: 'ADMIN' })
    ]);

    const activitiesToday = await ActivityLog.countDocuments({
      timestamp: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) }
    });

    res.json({
      summary: {
        totalUsers,
        activeUsers,
        totalActivities,
        admins,
        activitiesToday
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
