import React, { useState, useEffect } from 'react';
import {
  Container,
  Grid,
  Paper,
  Typography,
  Card,
  CardContent,
  CardActions,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Box,
  Chip,
  LinearProgress,
  Alert,
  Tab,
  Tabs
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import TimelineIcon from '@mui/icons-material/Timeline';
import BuildIcon from '@mui/icons-material/Build';
import toast from 'react-hot-toast';
import { llamaService, maintenanceService, vehicleService } from '../../services/api';

function TabPanel(props) {
  const { children, value, index, ...other } = props;
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`tabpanel-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

export default function EnhancedMaintenance() {
  const [maintenances, setMaintenances] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tabValue, setTabValue] = useState(0);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [llamaReport, setLlamaReport] = useState(null);
  const [selectedVehicle, setSelectedVehicle] = useState(null);

  const [formData, setFormData] = useState({
    vehicleId: '',
    type: '',
    description: '',
    coût: '',
    date: new Date().toISOString().split('T')[0],
    technicien: '',
    prochaine_maintenance: '',
    kilométrage: '',
    prochain_kilométrage: '',
    statut: 'en_attente',
    notes: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [mainRes, vehiclesRes] = await Promise.all([
        maintenanceService.getAll(),
        vehicleService.getAll()
      ]);
      setMaintenances(Array.isArray(mainRes.data) ? mainRes.data : []);
      setVehicles(Array.isArray(vehiclesRes.data) ? vehiclesRes.data : []);
    } catch (error) {
      console.error('Erreur chargement données:', error);
      toast.error('Impossible de charger la maintenance et les voitures.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddMaintenance = () => {
    setEditingId(null);
    setFormData({
      vehicleId: '',
      type: '',
      description: '',
      coût: '',
      date: new Date().toISOString().split('T')[0],
      technicien: '',
      prochaine_maintenance: '',
      kilométrage: '',
      prochain_kilométrage: '',
      statut: 'en_attente',
      notes: ''
    });
    setOpenDialog(true);
  };

  const handleEditMaintenance = (maintenance) => {
    setEditingId(maintenance._id);
    setFormData({
      vehicleId: maintenance.vehicleId?._id || maintenance.vehicleId || '',
      type: maintenance.type || '',
      description: maintenance.description || '',
      coût: maintenance.coût || '',
      date: maintenance.date ? new Date(maintenance.date).toISOString().split('T')[0] : '',
      technicien: maintenance.technicien || '',
      prochaine_maintenance: maintenance.prochaine_maintenance
        ? new Date(maintenance.prochaine_maintenance).toISOString().split('T')[0]
        : '',
      kilométrage: maintenance.kilométrage || '',
      prochain_kilométrage: maintenance.prochain_kilométrage || '',
      statut: maintenance.statut || 'en_attente',
      notes: maintenance.notes || ''
    });
    setOpenDialog(true);
  };

  const handleSaveMaintenance = async () => {
    try {
      if (!formData.vehicleId || !formData.type || !formData.description.trim()) {
        toast.error('Voiture, type et description sont obligatoires.');
        return;
      }
      const payload = {
        ...formData,
        coût: formData.coût === '' ? undefined : Number(formData.coût),
        kilométrage: formData.kilométrage === '' ? undefined : Number(formData.kilométrage),
        prochain_kilométrage: formData.prochain_kilométrage === ''
          ? null
          : Number(formData.prochain_kilométrage),
        prochaine_maintenance: formData.prochaine_maintenance || null,
      };
      if (editingId) {
        await maintenanceService.update(editingId, payload);
      } else {
        await maintenanceService.create(payload);
      }
      setOpenDialog(false);
      await fetchData();
      toast.success('Maintenance enregistrée.');
    } catch (error) {
      console.error('Erreur sauvegarde:', error);
      toast.error(error.response?.data?.message || 'Erreur lors de la sauvegarde.');
    }
  };

  const handleDeleteMaintenance = async (id) => {
    if (window.confirm('Confirmer la suppression?')) {
      try {
        await maintenanceService.delete(id);
        await fetchData();
        toast.success('Maintenance supprimée.');
      } catch (error) {
        console.error('Erreur suppression:', error);
        toast.error(error.response?.data?.message || 'Erreur lors de la suppression.');
      }
    }
  };

  const generateLlamaReport = async (vehicleId) => {
    try {
      setSelectedVehicle(vehicleId);
      const response = await llamaService.generateMaintenanceReport(vehicleId);
      setLlamaReport(response.data);
    } catch (error) {
      console.error('Erreur génération rapport:', error);
      toast.error(error.response?.data?.error || 'Impossible de générer le rapport de maintenance.');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'complétée':
        return 'success';
      case 'en_attente':
        return 'warning';
      case 'annulée':
        return 'error';
      default:
        return 'default';
    }
  };

  const getTypeIcon = (type) => {
    const icons = {
      'vidange': '🛢️',
      'pneus': '🛞',
      'freins': '🛑',
      'filtre': '🔧',
      'révision': '📋',
      'autre': '⚙️'
    };
    return icons[type] || '🔧';
  };

  if (loading) {
    return (
      <Container sx={{ py: 4 }}>
        <LinearProgress />
      </Container>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 'bold' }}>
          🔧 Gestion Maintenance Avancée
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleAddMaintenance}
          sx={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}
        >
          Nouvelle Maintenance
        </Button>
      </Box>

      <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)} sx={{ mb: 3 }}>
        <Tab label="Historique Complet" icon={<TimelineIcon />} />
        <Tab label="Rapports IA" icon={<BuildIcon />} />
        <Tab label="Statistiques" icon={<BuildIcon />} />
      </Tabs>

      <TabPanel value={tabValue} index={0}>
        <TableContainer component={Paper}>
          <Table>
            <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 'bold' }}>Véhicule</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Type</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Description</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Coût</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Date</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Prochaine échéance</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Technicien</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Statut</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {maintenances.map((maintenance) => (
                <TableRow key={maintenance._id} hover>
                  <TableCell>
                    {maintenance.vehicleId?.registration_number ||
                      vehicles.find(v => v._id === maintenance.vehicleId)?.registration_number || 'N/A'}
                  </TableCell>
                  <TableCell>{getTypeIcon(maintenance.type)} {maintenance.type}</TableCell>
                  <TableCell>{maintenance.description || '-'}</TableCell>
                  <TableCell sx={{ fontWeight: 'bold', color: '#f44336' }}>
                    {maintenance.coût == null ? '—' : `${maintenance.coût} MAD`}
                  </TableCell>
                  <TableCell>{new Date(maintenance.date).toLocaleDateString()}</TableCell>
                  <TableCell>
                    {maintenance.prochaine_maintenance
                      ? new Date(maintenance.prochaine_maintenance).toLocaleDateString()
                      : '—'}
                    {maintenance.prochain_kilométrage != null
                      ? ` · ${maintenance.prochain_kilométrage} km`
                      : ''}
                  </TableCell>
                  <TableCell>{maintenance.technicien || '-'}</TableCell>
                  <TableCell>
                    <Chip
                      label={maintenance.statut}
                      color={getStatusColor(maintenance.statut)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      size="small"
                      startIcon={<EditIcon />}
                      onClick={() => handleEditMaintenance(maintenance)}
                    >
                      Éditer
                    </Button>
                    <Button
                      size="small"
                      startIcon={<DeleteIcon />}
                      color="error"
                      onClick={() => handleDeleteMaintenance(maintenance._id)}
                    >
                      Supprimer
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </TabPanel>

      <TabPanel value={tabValue} index={1}>
        <Grid container spacing={3}>
          <Grid item xs={12}>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Sélectionnez un véhicule pour un rapport IA détaillé
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {vehicles.map((vehicle) => (
                <Button
                  key={vehicle._id}
                  variant={selectedVehicle === vehicle._id ? 'contained' : 'outlined'}
                  onClick={() => generateLlamaReport(vehicle._id)}
                >
                  {vehicle.registration_number}
                </Button>
              ))}
            </Box>
          </Grid>

          {llamaReport && (
            <Grid item xs={12}>
              <Paper sx={{ p: 3, backgroundColor: '#f9f9f9' }}>
                {llamaReport.success ? (
                  <Box>
                    <Typography variant="h6" sx={{ mb: 2, fontWeight: 'bold' }}>
                      📋 Rapport Maintenance Intelligent
                    </Typography>
                    <Typography component="div" sx={{ whiteSpace: 'pre-wrap', mb: 2 }}>
                      {llamaReport.report}
                    </Typography>
                    {llamaReport.recommendations && llamaReport.recommendations.length > 0 && (
                      <Box>
                        <Typography variant="subtitle1" sx={{ fontWeight: 'bold', mb: 1 }}>
                          Recommandations:
                        </Typography>
                        {llamaReport.recommendations.map((rec, idx) => (
                          <Alert key={idx} severity="info" sx={{ mb: 1 }}>
                            {rec}
                          </Alert>
                        ))}
                      </Box>
                    )}
                  </Box>
                ) : (
                  <Alert severity="error">
                    Erreur: {llamaReport.error || 'Impossible de générer le rapport'}
                  </Alert>
                )}
              </Paper>
            </Grid>
          )}
        </Grid>
      </TabPanel>

      <TabPanel value={tabValue} index={2}>
        <Grid container spacing={3}>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  Total Maintenances
                </Typography>
                <Typography variant="h5">
                  {maintenances.length}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  Coût Total
                </Typography>
                <Typography variant="h5" sx={{ color: '#f44336' }}>
                  {Math.round(maintenances.reduce((sum, m) => sum + (m.coût || 0), 0))} MAD
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  Complétées
                </Typography>
                <Typography variant="h5" sx={{ color: '#4caf50' }}>
                  {maintenances.filter(m => m.statut === 'complétée').length}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </TabPanel>

      {/* Dialog Ajout/Édition */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingId ? 'Éditer Maintenance' : 'Nouvelle Maintenance'}
        </DialogTitle>
        <DialogContent sx={{ pt: 3 }}>
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Véhicule</InputLabel>
            <Select
              value={formData.vehicleId}
              onChange={(e) => setFormData({ ...formData, vehicleId: e.target.value })}
            >
              {vehicles.map((v) => (
                <MenuItem key={v._id} value={v._id}>
                  {v.registration_number}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Type</InputLabel>
            <Select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value })}
            >
              <MenuItem value="vidange">Vidange</MenuItem>
              <MenuItem value="pneus">Pneus</MenuItem>
              <MenuItem value="freins">Freins</MenuItem>
              <MenuItem value="filtre">Filtre</MenuItem>
              <MenuItem value="révision">Révision</MenuItem>
              <MenuItem value="autre">Autre</MenuItem>
            </Select>
          </FormControl>

          <TextField
            fullWidth
            label="Description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            sx={{ mb: 2 }}
          />

          <TextField
            fullWidth
            label="Coût (MAD)"
            type="number"
            value={formData.coût}
            onChange={(e) => setFormData({ ...formData, coût: e.target.value })}
            sx={{ mb: 2 }}
          />

          <TextField
            fullWidth
            label="Date"
            type="date"
            value={formData.date}
            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
            InputLabelProps={{ shrink: true }}
            sx={{ mb: 2 }}
          />

          <TextField
            fullWidth
            label="Technicien"
            value={formData.technicien}
            onChange={(e) => setFormData({ ...formData, technicien: e.target.value })}
            sx={{ mb: 2 }}
          />

          <TextField
            fullWidth
            label="Kilométrage lors de l’intervention"
            type="number"
            value={formData.kilométrage}
            onChange={(e) => setFormData({ ...formData, kilométrage: e.target.value })}
            sx={{ mb: 2 }}
          />

          <TextField
            fullWidth
            label="Prochaine échéance kilométrique (km)"
            type="number"
            value={formData.prochain_kilométrage}
            onChange={(e) => setFormData({ ...formData, prochain_kilométrage: e.target.value })}
            inputProps={{ min: 0 }}
            helperText="Une alerte sera créée quand l’odomètre icCar atteindra cette valeur."
            sx={{ mb: 2 }}
          />
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Statut</InputLabel>
            <Select
              value={formData.statut}
              onChange={(e) => setFormData({ ...formData, statut: e.target.value })}
            >
              <MenuItem value="en_attente">En attente</MenuItem>
              <MenuItem value="complétée">Complétée</MenuItem>
              <MenuItem value="annulée">Annulée</MenuItem>
            </Select>
          </FormControl>

          <TextField
            fullWidth
            label="Notes"
            multiline
            rows={3}
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Annuler</Button>
          <Button onClick={handleSaveMaintenance} variant="contained">
            Sauvegarder
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
