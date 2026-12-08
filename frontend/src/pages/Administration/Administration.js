import React, { useState, useEffect } from 'react';
import {
  Container, Paper, Tabs, Tab, Card, CardContent, CardHeader, Button,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  Select, MenuItem, FormControl, InputLabel, Chip, Alert, Pagination,
  Box, Grid, IconButton, Tooltip, Switch, FormControlLabel, LinearProgress,
  List, ListItem, ListItemText, ListItemIcon, Badge, Snackbar
} from '@mui/material';
import {
  Edit as EditIcon, Delete as DeleteIcon, Add as AddIcon,
  Download as DownloadIcon, Refresh as RefreshIcon,
  Settings as SettingsIcon, PeopleAlt as PeopleIcon,
  Description as LogIcon, Assessment as ReportIcon,
  Close as CloseIcon, CheckCircle as CheckIcon,
  Warning as WarningIcon, Error as ErrorIcon,
  Info as InfoIcon
} from '@mui/icons-material';
import axios from 'axios';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const API_URL = 'http://localhost:5000/api';

const Administration = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', type: 'success' });

  // ==================== UTILISATEURS ====================
  const [users, setUsers] = useState([]);
  const [openUserDialog, setOpenUserDialog] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userData, setUserData] = useState({
    firstName: '', lastName: '', email: '', phone: '', role: 'USER', status: 'ACTIF'
  });
  const [userPage, setUserPage] = useState(1);
  const [userStats, setUserStats] = useState({ total: 0, active: 0, inactive: 0, admin: 0 });

  // ==================== ACTIVITÉS ====================
  const [activities, setActivities] = useState([]);
  const [activityFilter, setActivityFilter] = useState({ type: '', user: '', dateFrom: '', dateTo: '' });
  const [activityPage, setActivityPage] = useState(1);
  const [activityStats, setActivityStats] = useState({ total: 0, today: 0, thisWeek: 0 });

  // ==================== CONFIGURATION ====================
  const [config, setConfig] = useState({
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
  });
  const [configEditing, setConfigEditing] = useState(false);

  // ==================== RAPPORTS ====================
  const [reports, setReports] = useState([]);
  const [reportType, setReportType] = useState('activity');
  const [reportDateRange, setReportDateRange] = useState({ from: '', to: '' });
  const [reportData, setReportData] = useState(null);

  // ==================== CHARGER DONNÉES ====================
  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    try {
      await Promise.all([
        loadUsers(),
        loadActivities(),
        loadConfig(),
        loadReports()
      ]);
    } catch (error) {
      showSnackbar('Erreur lors du chargement des données', 'error');
    }
  };

  const loadUsers = async () => {
    try {
      const response = await axios.get(`${API_URL}/users`);
      const userList = response.data || [];
      setUsers(userList);
      calculateUserStats(userList);
    } catch (error) {
      console.error('Erreur chargement utilisateurs:', error);
    }
  };

  const calculateUserStats = (userList) => {
    setUserStats({
      total: userList.length,
      active: userList.filter(u => u.status === 'ACTIF').length,
      inactive: userList.filter(u => u.status === 'INACTIF').length,
      admin: userList.filter(u => u.role === 'ADMIN').length
    });
  };

  const loadActivities = async () => {
    try {
      const response = await axios.get(`${API_URL}/activities`, {
        params: activityFilter
      });
      const actList = response.data || [];
      setActivities(actList);
      calculateActivityStats(actList);
    } catch (error) {
      console.error('Erreur chargement activités:', error);
    }
  };

  const calculateActivityStats = (actList) => {
    const today = new Date().toDateString();
    const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    setActivityStats({
      total: actList.length,
      today: actList.filter(a => new Date(a.timestamp).toDateString() === today).length,
      thisWeek: actList.filter(a => new Date(a.timestamp) >= oneWeekAgo).length
    });
  };

  const loadConfig = async () => {
    try {
      const response = await axios.get(`${API_URL}/admin/config`);
      setConfig({ ...config, ...response.data });
    } catch (error) {
      console.error('Erreur chargement config:', error);
    }
  };

  const loadReports = async () => {
    try {
      const response = await axios.get(`${API_URL}/admin/reports`);
      setReports(response.data || []);
    } catch (error) {
      console.error('Erreur chargement rapports:', error);
    }
  };

  // ==================== GESTION UTILISATEURS ====================
  const handleOpenUserDialog = (user = null) => {
    if (user) {
      setEditingUser(user);
      setUserData(user);
    } else {
      setEditingUser(null);
      setUserData({ firstName: '', lastName: '', email: '', phone: '', role: 'USER', status: 'ACTIF' });
    }
    setOpenUserDialog(true);
  };

  const handleCloseUserDialog = () => {
    setOpenUserDialog(false);
  };

  const handleSaveUser = async () => {
    if (!userData.firstName || !userData.lastName || !userData.email) {
      showSnackbar('Tous les champs sont requis', 'error');
      return;
    }

    try {
      if (editingUser) {
        await axios.put(`${API_URL}/users/${editingUser._id}`, userData);
        showSnackbar('Utilisateur mis à jour avec succès', 'success');
      } else {
        await axios.post(`${API_URL}/users`, userData);
        showSnackbar('Utilisateur créé avec succès', 'success');
      }
      handleCloseUserDialog();
      loadUsers();
    } catch (error) {
      showSnackbar('Erreur lors de la sauvegarde', 'error');
    }
  };

  const handleDeleteUser = async (userId) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur?')) {
      try {
        await axios.delete(`${API_URL}/users/${userId}`);
        showSnackbar('Utilisateur supprimé avec succès', 'success');
        loadUsers();
      } catch (error) {
        showSnackbar('Erreur lors de la suppression', 'error');
      }
    }
  };

  // ==================== GESTION CONFIGURATION ====================
  const handleSaveConfig = async () => {
    try {
      await axios.post(`${API_URL}/admin/config`, config);
      showSnackbar('Configuration sauvegardée avec succès', 'success');
      setConfigEditing(false);
    } catch (error) {
      showSnackbar('Erreur lors de la sauvegarde', 'error');
    }
  };

  // ==================== EXPORT ====================
  const exportToCSV = (data, filename) => {
    const csv = [
      Object.keys(data[0] || {}).join(','),
      ...data.map(item => Object.values(item).join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    showSnackbar('Export réussi', 'success');
  };

  const showSnackbar = (message, type = 'info') => {
    setSnackbar({ open: true, message, type });
    setTimeout(() => setSnackbar({ ...snackbar, open: false }), 3000);
  };

  // ==================== PAGINATION ====================
  const itemsPerPage = 10;
  const paginatedUsers = users.slice((userPage - 1) * itemsPerPage, userPage * itemsPerPage);
  const paginatedActivities = activities.slice((activityPage - 1) * itemsPerPage, activityPage * itemsPerPage);

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 4 }}>
        <h1 style={{ color: '#667eea', fontSize: '2.5rem' }}>⚙️ Administration</h1>
        <Button
          variant="contained"
          startIcon={<RefreshIcon />}
          onClick={loadAllData}
          sx={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}
        >
          Actualiser
        </Button>
      </Box>

      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={activeTab}
          onChange={(e, newValue) => setActiveTab(newValue)}
          sx={{ borderBottom: '2px solid #e0e0e0' }}
        >
          <Tab icon={<PeopleIcon />} label="Gestion Utilisateurs" />
          <Tab icon={<LogIcon />} label="Journaux d'Activité" />
          <Tab icon={<SettingsIcon />} label="Configuration" />
          <Tab icon={<ReportIcon />} label="Rapports" />
        </Tabs>
      </Paper>

      {/* ==================== TAB 1: UTILISATEURS ==================== */}
      {activeTab === 0 && (
        <Box>
          {/* Stats */}
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={12} sm={6} md={3}>
              <Card sx={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}>
                <CardContent>
                  <div style={{ fontSize: '2rem', fontWeight: 'bold' }}>{userStats.total}</div>
                  <div style={{ fontSize: '0.9rem', opacity: 0.9 }}>Total Utilisateurs</div>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Card sx={{ background: 'linear-gradient(135deg, #34a853 0%, #2d8e47 100%)', color: 'white' }}>
                <CardContent>
                  <div style={{ fontSize: '2rem', fontWeight: 'bold' }}>{userStats.active}</div>
                  <div style={{ fontSize: '0.9rem', opacity: 0.9 }}>Actifs</div>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Card sx={{ background: 'linear-gradient(135deg, #fbbc04 0%, #f99800 100%)', color: 'white' }}>
                <CardContent>
                  <div style={{ fontSize: '2rem', fontWeight: 'bold' }}>{userStats.admin}</div>
                  <div style={{ fontSize: '0.9rem', opacity: 0.9 }}>Administrateurs</div>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Card sx={{ background: 'linear-gradient(135deg, #ea4335 0%, #d33527 100%)', color: 'white' }}>
                <CardContent>
                  <div style={{ fontSize: '2rem', fontWeight: 'bold' }}>{userStats.inactive}</div>
                  <div style={{ fontSize: '0.9rem', opacity: 0.9 }}>Inactifs</div>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Actions */}
          <Box sx={{ mb: 2, display: 'flex', gap: 1 }}>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => handleOpenUserDialog()}
              sx={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}
            >
              Nouveau Utilisateur
            </Button>
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={() => exportToCSV(users, 'utilisateurs.csv')}
            >
              Exporter CSV
            </Button>
          </Box>

          {/* Table */}
          <TableContainer component={Paper}>
            <Table>
              <TableHead sx={{ background: '#f5f5f5' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 'bold' }}>Nom</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Email</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Rôle</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Statut</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Date Création</TableCell>
                  <TableCell sx={{ fontWeight: 'bold', textAlign: 'center' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {paginatedUsers.map((user) => (
                  <TableRow key={user._id} hover>
                    <TableCell>{user.firstName} {user.lastName}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      <Chip
                        label={user.role}
                        color={user.role === 'ADMIN' ? 'error' : 'primary'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={user.status}
                        color={user.status === 'ACTIF' ? 'success' : 'warning'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      {new Date(user.created_at).toLocaleDateString('fr-FR')}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Tooltip title="Modifier">
                        <IconButton
                          size="small"
                          onClick={() => handleOpenUserDialog(user)}
                          sx={{ color: '#667eea' }}
                        >
                          <EditIcon />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer">
                        <IconButton
                          size="small"
                          onClick={() => handleDeleteUser(user._id)}
                          sx={{ color: '#ea4335' }}
                        >
                          <DeleteIcon />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
            <Pagination
              count={Math.ceil(users.length / itemsPerPage)}
              page={userPage}
              onChange={(e, value) => setUserPage(value)}
            />
          </Box>

          {/* User Dialog */}
          <Dialog open={openUserDialog} onClose={handleCloseUserDialog} maxWidth="sm" fullWidth>
            <DialogTitle>
              {editingUser ? 'Modifier Utilisateur' : 'Nouveau Utilisateur'}
            </DialogTitle>
            <DialogContent sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField
                label="Prénom"
                fullWidth
                value={userData.firstName}
                onChange={(e) => setUserData({ ...userData, firstName: e.target.value })}
              />
              <TextField
                label="Nom"
                fullWidth
                value={userData.lastName}
                onChange={(e) => setUserData({ ...userData, lastName: e.target.value })}
              />
              <TextField
                label="Email"
                type="email"
                fullWidth
                value={userData.email}
                onChange={(e) => setUserData({ ...userData, email: e.target.value })}
              />
              <TextField
                label="Téléphone"
                fullWidth
                value={userData.phone}
                onChange={(e) => setUserData({ ...userData, phone: e.target.value })}
              />
              <FormControl fullWidth>
                <InputLabel>Rôle</InputLabel>
                <Select
                  value={userData.role}
                  onChange={(e) => setUserData({ ...userData, role: e.target.value })}
                  label="Rôle"
                >
                  <MenuItem value="USER">Utilisateur</MenuItem>
                  <MenuItem value="SUPERVISOR">Superviseur</MenuItem>
                  <MenuItem value="ADMIN">Administrateur</MenuItem>
                </Select>
              </FormControl>
              <FormControl fullWidth>
                <InputLabel>Statut</InputLabel>
                <Select
                  value={userData.status}
                  onChange={(e) => setUserData({ ...userData, status: e.target.value })}
                  label="Statut"
                >
                  <MenuItem value="ACTIF">Actif</MenuItem>
                  <MenuItem value="INACTIF">Inactif</MenuItem>
                  <MenuItem value="SUSPENDU">Suspendu</MenuItem>
                </Select>
              </FormControl>
            </DialogContent>
            <DialogActions>
              <Button onClick={handleCloseUserDialog}>Annuler</Button>
              <Button
                onClick={handleSaveUser}
                variant="contained"
                sx={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}
              >
                Enregistrer
              </Button>
            </DialogActions>
          </Dialog>
        </Box>
      )}

      {/* ==================== TAB 2: ACTIVITÉS ==================== */}
      {activeTab === 1 && (
        <Box>
          {/* Stats */}
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={12} sm={4}>
              <Card sx={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}>
                <CardContent>
                  <div style={{ fontSize: '2rem', fontWeight: 'bold' }}>{activityStats.total}</div>
                  <div style={{ fontSize: '0.9rem' }}>Activités Totales</div>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Card sx={{ background: 'linear-gradient(135deg, #34a853 0%, #2d8e47 100%)', color: 'white' }}>
                <CardContent>
                  <div style={{ fontSize: '2rem', fontWeight: 'bold' }}>{activityStats.today}</div>
                  <div style={{ fontSize: '0.9rem' }}>Aujourd'hui</div>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Card sx={{ background: 'linear-gradient(135deg, #4285f4 0%, #1966cc 100%)', color: 'white' }}>
                <CardContent>
                  <div style={{ fontSize: '2rem', fontWeight: 'bold' }}>{activityStats.thisWeek}</div>
                  <div style={{ fontSize: '0.9rem' }}>Cette Semaine</div>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Filtres */}
          <Card sx={{ mb: 2, p: 2 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6} md={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Type</InputLabel>
                  <Select
                    value={activityFilter.type}
                    onChange={(e) => setActivityFilter({ ...activityFilter, type: e.target.value })}
                    label="Type"
                  >
                    <MenuItem value="">Tous</MenuItem>
                    <MenuItem value="LOGIN">Connexion</MenuItem>
                    <MenuItem value="CREATE">Création</MenuItem>
                    <MenuItem value="UPDATE">Modification</MenuItem>
                    <MenuItem value="DELETE">Suppression</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  label="Utilisateur"
                  size="small"
                  fullWidth
                  value={activityFilter.user}
                  onChange={(e) => setActivityFilter({ ...activityFilter, user: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  label="Du"
                  type="date"
                  size="small"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  value={activityFilter.dateFrom}
                  onChange={(e) => setActivityFilter({ ...activityFilter, dateFrom: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Button
                  variant="contained"
                  fullWidth
                  onClick={loadActivities}
                  sx={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', height: '40px' }}
                >
                  Filtrer
                </Button>
              </Grid>
            </Grid>
          </Card>

          {/* Table Activités */}
          <TableContainer component={Paper}>
            <Table>
              <TableHead sx={{ background: '#f5f5f5' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 'bold' }}>Type</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Utilisateur</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Description</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Date/Heure</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Statut</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {paginatedActivities.map((activity, idx) => (
                  <TableRow key={idx} hover>
                    <TableCell>
                      <Chip
                        label={activity.type}
                        size="small"
                        icon={activity.type === 'LOGIN' ? <CheckIcon /> : <InfoIcon />}
                      />
                    </TableCell>
                    <TableCell>{activity.user}</TableCell>
                    <TableCell>{activity.description}</TableCell>
                    <TableCell>
                      {new Date(activity.timestamp).toLocaleString('fr-FR')}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={activity.status || 'OK'}
                        size="small"
                        color={activity.status === 'ERROR' ? 'error' : 'success'}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={() => exportToCSV(activities, 'activites.csv')}
            >
              Exporter CSV
            </Button>
            <Pagination
              count={Math.ceil(activities.length / itemsPerPage)}
              page={activityPage}
              onChange={(e, value) => setActivityPage(value)}
            />
          </Box>
        </Box>
      )}

      {/* ==================== TAB 3: CONFIGURATION ==================== */}
      {activeTab === 2 && (
        <Box>
          <Card>
            <CardHeader
              title="⚙️ Configuration Système"
              action={
                <Box sx={{ display: 'flex', gap: 1 }}>
                  {!configEditing ? (
                    <Button
                      onClick={() => setConfigEditing(true)}
                      sx={{ color: '#667eea' }}
                    >
                      Modifier
                    </Button>
                  ) : (
                    <>
                      <Button
                        onClick={() => setConfigEditing(false)}
                        sx={{ color: '#999' }}
                      >
                        Annuler
                      </Button>
                      <Button
                        onClick={handleSaveConfig}
                        variant="contained"
                        sx={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}
                      >
                        Enregistrer
                      </Button>
                    </>
                  )}
                </Box>
              }
            />
            <CardContent sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 3 }}>
              {/* Infos App */}
              <Box sx={{ p: 2, border: '1px solid #e0e0e0', borderRadius: '8px' }}>
                <h4 style={{ color: '#667eea', marginTop: 0 }}>📱 Information App</h4>
                <TextField
                  label="Nom App"
                  value={config.appName}
                  onChange={(e) => setConfig({ ...config, appName: e.target.value })}
                  disabled={!configEditing}
                  fullWidth
                  size="small"
                  sx={{ mb: 1 }}
                />
                <TextField
                  label="Version"
                  value={config.appVersion}
                  onChange={(e) => setConfig({ ...config, appVersion: e.target.value })}
                  disabled={!configEditing}
                  fullWidth
                  size="small"
                />
              </Box>

              {/* Sécurité */}
              <Box sx={{ p: 2, border: '1px solid #e0e0e0', borderRadius: '8px' }}>
                <h4 style={{ color: '#667eea', marginTop: 0 }}>🔒 Sécurité</h4>
                <TextField
                  label="Max Tentatives Login"
                  type="number"
                  value={config.maxLoginAttempts}
                  onChange={(e) => setConfig({ ...config, maxLoginAttempts: parseInt(e.target.value) })}
                  disabled={!configEditing}
                  fullWidth
                  size="small"
                  sx={{ mb: 1 }}
                />
                <TextField
                  label="Timeout Session (min)"
                  type="number"
                  value={config.sessionTimeout}
                  onChange={(e) => setConfig({ ...config, sessionTimeout: parseInt(e.target.value) })}
                  disabled={!configEditing}
                  fullWidth
                  size="small"
                />
              </Box>

              {/* Notifications */}
              <Box sx={{ p: 2, border: '1px solid #e0e0e0', borderRadius: '8px' }}>
                <h4 style={{ color: '#667eea', marginTop: 0 }}>🔔 Notifications</h4>
                <FormControlLabel
                  control={
                    <Switch
                      checked={config.emailNotifications}
                      onChange={(e) => setConfig({ ...config, emailNotifications: e.target.checked })}
                      disabled={!configEditing}
                    />
                  }
                  label="Email Notifications"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={config.smsNotifications}
                      onChange={(e) => setConfig({ ...config, smsNotifications: e.target.checked })}
                      disabled={!configEditing}
                    />
                  }
                  label="SMS Notifications"
                />
              </Box>

              {/* Alertes */}
              <Box sx={{ p: 2, border: '1px solid #e0e0e0', borderRadius: '8px' }}>
                <h4 style={{ color: '#667eea', marginTop: 0 }}>⚠️ Alertes</h4>
                <TextField
                  label="Seuil d'Alerte (kg)"
                  type="number"
                  value={config.alertThreshold}
                  onChange={(e) => setConfig({ ...config, alertThreshold: parseInt(e.target.value) })}
                  disabled={!configEditing}
                  fullWidth
                  size="small"
                />
              </Box>

              {/* Sauvegarde */}
              <Box sx={{ p: 2, border: '1px solid #e0e0e0', borderRadius: '8px' }}>
                <h4 style={{ color: '#667eea', marginTop: 0 }}>💾 Sauvegarde</h4>
                <FormControlLabel
                  control={
                    <Switch
                      checked={config.backupDaily}
                      onChange={(e) => setConfig({ ...config, backupDaily: e.target.checked })}
                      disabled={!configEditing}
                    />
                  }
                  label="Sauvegarde Quotidienne"
                />
                {config.backupDaily && (
                  <TextField
                    label="Heure"
                    type="time"
                    value={config.backupTime}
                    onChange={(e) => setConfig({ ...config, backupTime: e.target.value })}
                    disabled={!configEditing}
                    fullWidth
                    size="small"
                    sx={{ mt: 1 }}
                  />
                )}
              </Box>

              {/* Limite API */}
              <Box sx={{ p: 2, border: '1px solid #e0e0e0', borderRadius: '8px' }}>
                <h4 style={{ color: '#667eea', marginTop: 0 }}>🔗 API</h4>
                <TextField
                  label="Rate Limit (req/heure)"
                  type="number"
                  value={config.apiRateLimit}
                  onChange={(e) => setConfig({ ...config, apiRateLimit: parseInt(e.target.value) })}
                  disabled={!configEditing}
                  fullWidth
                  size="small"
                />
              </Box>

              {/* Langue */}
              <Box sx={{ p: 2, border: '1px solid #e0e0e0', borderRadius: '8px' }}>
                <h4 style={{ color: '#667eea', marginTop: 0 }}>🌐 Localisation</h4>
                <FormControl fullWidth size="small">
                  <InputLabel>Langue</InputLabel>
                  <Select
                    value={config.language}
                    onChange={(e) => setConfig({ ...config, language: e.target.value })}
                    disabled={!configEditing}
                    label="Langue"
                  >
                    <MenuItem value="fr">Français</MenuItem>
                    <MenuItem value="en">English</MenuItem>
                    <MenuItem value="ar">العربية</MenuItem>
                  </Select>
                </FormControl>
              </Box>

              {/* Mode Maintenance */}
              <Box sx={{ p: 2, border: '2px solid #fbbc04', borderRadius: '8px', gridColumn: '1 / -1' }}>
                <h4 style={{ color: '#fbbc04', marginTop: 0 }}>🚧 Mode Maintenance</h4>
                <Alert severity="warning" sx={{ mb: 2 }}>
                  Lors de l'activation, l'app sera inaccessible aux utilisateurs normaux
                </Alert>
                <FormControlLabel
                  control={
                    <Switch
                      checked={config.maintenanceMode}
                      onChange={(e) => setConfig({ ...config, maintenanceMode: e.target.checked })}
                      disabled={!configEditing}
                    />
                  }
                  label="Activer Mode Maintenance"
                />
              </Box>
            </CardContent>
          </Card>
        </Box>
      )}

      {/* ==================== TAB 4: RAPPORTS ==================== */}
      {activeTab === 3 && (
        <Box>
          {/* Sélection Rapport */}
          <Card sx={{ mb: 3, p: 2 }}>
            <Grid container spacing={2} sx={{ mb: 2 }}>
              <Grid item xs={12} sm={6} md={3}>
                <FormControl fullWidth>
                  <InputLabel>Type de Rapport</InputLabel>
                  <Select
                    value={reportType}
                    onChange={(e) => setReportType(e.target.value)}
                    label="Type de Rapport"
                  >
                    <MenuItem value="activity">Activité Système</MenuItem>
                    <MenuItem value="users">Utilisateurs</MenuItem>
                    <MenuItem value="vehicles">Véhicules</MenuItem>
                    <MenuItem value="sessions">Sessions</MenuItem>
                    <MenuItem value="alerts">Alertes</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  label="Du"
                  type="date"
                  InputLabelProps={{ shrink: true }}
                  fullWidth
                  value={reportDateRange.from}
                  onChange={(e) => setReportDateRange({ ...reportDateRange, from: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  label="Au"
                  type="date"
                  InputLabelProps={{ shrink: true }}
                  fullWidth
                  value={reportDateRange.to}
                  onChange={(e) => setReportDateRange({ ...reportDateRange, to: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Button
                  variant="contained"
                  fullWidth
                  sx={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', height: '56px' }}
                  onClick={() => {
                    setReportData({
                      title: `Rapport ${reportType}`,
                      generated: new Date().toLocaleString('fr-FR'),
                      period: `${reportDateRange.from} au ${reportDateRange.to}`
                    });
                    showSnackbar('Rapport généré avec succès', 'success');
                  }}
                >
                  Générer
                </Button>
              </Grid>
            </Grid>
          </Card>

          {/* Rapports Disponibles */}
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={12} sm={6} md={4}>
              <Card sx={{ cursor: 'pointer', '&:hover': { boxShadow: 3 } }}>
                <CardContent sx={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '2.5rem', mb: 1 }}>📊</div>
                  <h3 style={{ margin: '0.5rem 0' }}>Rapport d'Activité</h3>
                  <p style={{ color: '#999', fontSize: '0.9rem' }}>Activités système détaillées</p>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
              <Card sx={{ cursor: 'pointer', '&:hover': { boxShadow: 3 } }}>
                <CardContent sx={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '2.5rem', mb: 1 }}>👥</div>
                  <h3 style={{ margin: '0.5rem 0' }}>Rapport Utilisateurs</h3>
                  <p style={{ color: '#999', fontSize: '0.9rem' }}>Gestion des utilisateurs</p>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
              <Card sx={{ cursor: 'pointer', '&:hover': { boxShadow: 3 } }}>
                <CardContent sx={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '2.5rem', mb: 1 }}>🚗</div>
                  <h3 style={{ margin: '0.5rem 0' }}>Rapport Véhicules</h3>
                  <p style={{ color: '#999', fontSize: '0.9rem' }}>État de la flotte</p>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Rapport Généré */}
          {reportData && (
            <Card>
              <CardHeader
                title={`📄 ${reportData.title}`}
                subheader={`Généré le: ${reportData.generated} | Période: ${reportData.period}`}
              />
              <CardContent>
                <Grid container spacing={2} sx={{ mb: 3 }}>
                  <Grid item xs={12} sm={6}>
                    <Box sx={{ p: 2, background: '#f5f5f5', borderRadius: '8px' }}>
                      <h4 style={{ marginTop: 0, color: '#667eea' }}>Résumé</h4>
                      <p>Total Entrées: <strong>1,234</strong></p>
                      <p>Critères: Tous les types</p>
                      <p>Période: {reportData.period}</p>
                    </Box>
                  </Grid>
                  <Grid item xs={12} sm={6} sx={{ display: 'flex', gap: 1 }}>
                    <Button
                      variant="outlined"
                      startIcon={<DownloadIcon />}
                      onClick={() => showSnackbar('PDF en téléchargement...', 'success')}
                    >
                      PDF
                    </Button>
                    <Button
                      variant="outlined"
                      startIcon={<DownloadIcon />}
                      onClick={() => showSnackbar('Excel en téléchargement...', 'success')}
                    >
                      Excel
                    </Button>
                    <Button
                      variant="outlined"
                      onClick={() => window.print()}
                    >
                      Imprimer
                    </Button>
                  </Grid>
                </Grid>

                {/* Graphique exemple */}
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={[
                    { name: 'Lun', value: 120 },
                    { name: 'Mar', value: 150 },
                    { name: 'Mer', value: 130 },
                    { name: 'Jeu', value: 200 },
                    { name: 'Ven', value: 180 },
                  ]}>
                    <CartesianGrid />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <ChartTooltip />
                    <Bar dataKey="value" fill="#667eea" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
        </Box>
      )}

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert severity={snackbar.type}>{snackbar.message}</Alert>
      </Snackbar>
    </Container>
  );
};

export default Administration;
