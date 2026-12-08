import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { routeService, vehicleService, driverService } from '../../services/api';
import { useSocket } from '../../context/SocketContext';

const initialForm = () => ({
  vehicleId: '',
  driverId: '',
  origin: '',
  destination: '',
  date_début: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16),
  observations: ''
});

const statusColor = {
  planifiée: 'info',
  en_cours: 'warning',
  complétée: 'success',
  annulée: 'default'
};

const Trips = () => {
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const { socket } = useSocket();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [vehicleResponse, driverResponse, routeResponse] = await Promise.all([
        vehicleService.getAll(),
        driverService.getAll(),
        routeService.getAll()
      ]);
      setVehicles((vehicleResponse.data || []).filter((vehicle) => vehicle.type === 'VOITURE_SERVICE'));
      setDrivers((driverResponse.data || []).filter((driver) => driver.statut === 'actif'));
      setRoutes(Array.isArray(routeResponse.data) ? routeResponse.data : []);
    } catch (requestError) {
      console.error('Erreur de chargement des trajets:', requestError);
      setError(requestError.response?.data?.message || 'Impossible de charger les trajets.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('route-updated', loadData);
    return () => socket.off('route-updated', loadData);
  }, [socket, loadData]);

  const saveTrip = async () => {
    if (!form.vehicleId || !form.driverId || !form.origin.trim() || !form.destination.trim() || !form.date_début) {
      setError('Choisis une voiture, un conducteur, un départ, une destination et une date.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const departure = new Date(form.date_début);
      await routeService.create({
        vehicleId: form.vehicleId,
        driverId: form.driverId,
        point_départ: { adresse: form.origin.trim(), heure: departure },
        point_arrivée: { adresse: form.destination.trim() },
        date_début: departure,
        observations: form.observations.trim(),
        statut: 'planifiée'
      });
      setDialogOpen(false);
      setForm(initialForm());
      setNotice('Trajet planifié et conducteur affecté.');
      await loadData();
    } catch (requestError) {
      console.error('Erreur de création du trajet:', requestError);
      setError(requestError.response?.data?.message || 'Impossible de planifier ce trajet.');
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (route, statut) => {
    setError('');
    try {
      const now = new Date();
      const changes = { statut };
      if (statut === 'en_cours') {
        changes.date_début = now;
        changes.point_départ = {
          ...route.point_départ,
          heure: now
        };
      }
      if (statut === 'complétée' || statut === 'annulée') changes.date_fin = now;
      await routeService.update(route._id, changes);
      setNotice(statut === 'complétée' ? 'Trajet terminé.' : `Trajet ${statut.replace('_', ' ')}.`);
      await loadData();
    } catch (requestError) {
      console.error('Erreur de mise à jour du trajet:', requestError);
      setError(requestError.response?.data?.message || 'Impossible de mettre à jour le trajet.');
    }
  };

  const getVehicleName = (route) => route.vehicleId?.registration_number ||
    vehicles.find((vehicle) => vehicle._id === route.vehicleId)?.registration_number || 'Voiture inconnue';
  const getDriverName = (route) => {
    const driver = route.driverId;
    if (driver && typeof driver === 'object') return [driver.prénom, driver.nom].filter(Boolean).join(' ');
    const match = drivers.find((item) => item._id === driver);
    return match ? [match.prénom, match.nom].filter(Boolean).join(' ') : 'Conducteur inconnu';
  };

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={700}>Trajets et affectations</Typography>
          <Typography color="text.secondary">Planifie une sortie et associe la voiture à son conducteur.</Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => {
            setError('');
            setNotice('');
            setForm(initialForm());
            setDialogOpen(true);
          }}
        >
          Planifier un trajet
        </Button>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" onClose={() => setNotice('')} sx={{ mb: 2 }}>{notice}</Alert>}

      <TableContainer component={Paper} sx={{ borderRadius: 3 }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Voiture</TableCell>
              <TableCell>Conducteur</TableCell>
              <TableCell>Départ</TableCell>
              <TableCell>Destination</TableCell>
              <TableCell>Date prévue</TableCell>
              <TableCell>Statut</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {!loading && routes.length === 0 && (
              <TableRow><TableCell colSpan={7} align="center">Aucun trajet enregistré.</TableCell></TableRow>
            )}
            {routes.map((route) => (
              <TableRow key={route._id} hover>
                <TableCell>{getVehicleName(route)}</TableCell>
                <TableCell>{getDriverName(route)}</TableCell>
                <TableCell>{route.point_départ?.adresse || '—'}</TableCell>
                <TableCell>{route.point_arrivée?.adresse || '—'}</TableCell>
                <TableCell>{route.date_début ? new Date(route.date_début).toLocaleString() : '—'}</TableCell>
                <TableCell>
                  <Chip size="small" color={statusColor[route.statut] || 'default'} label={route.statut} />
                </TableCell>
                <TableCell>
                  {route.statut === 'planifiée' && (
                    <Button size="small" onClick={() => updateStatus(route, 'en_cours')}>Démarrer</Button>
                  )}
                  {route.statut === 'en_cours' && (
                    <Button size="small" color="success" onClick={() => updateStatus(route, 'complétée')}>Terminer</Button>
                  )}
                  {['planifiée', 'en_cours'].includes(route.statut) && (
                    <Button size="small" color="error" onClick={() => updateStatus(route, 'annulée')}>Annuler</Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {loading && <TableRow><TableCell colSpan={7} align="center">Chargement des trajets…</TableCell></TableRow>}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Planifier un trajet</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '12px !important' }}>
          <FormControl fullWidth>
            <InputLabel>Voiture de service</InputLabel>
            <Select
              value={form.vehicleId}
              label="Voiture de service"
              onChange={(event) => setForm((current) => ({ ...current, vehicleId: event.target.value }))}
            >
              {vehicles.map((vehicle) => (
                <MenuItem key={vehicle._id} value={vehicle._id}>{vehicle.registration_number}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl fullWidth>
            <InputLabel>Conducteur</InputLabel>
            <Select
              value={form.driverId}
              label="Conducteur"
              onChange={(event) => setForm((current) => ({ ...current, driverId: event.target.value }))}
            >
              {drivers.map((driver) => (
                <MenuItem key={driver._id} value={driver._id}>
                  {[driver.prénom, driver.nom].filter(Boolean).join(' ')}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            label="Lieu de départ"
            value={form.origin}
            onChange={(event) => setForm((current) => ({ ...current, origin: event.target.value }))}
            fullWidth
          />
          <TextField
            label="Destination"
            value={form.destination}
            onChange={(event) => setForm((current) => ({ ...current, destination: event.target.value }))}
            fullWidth
          />
          <TextField
            label="Date et heure prévues"
            type="datetime-local"
            value={form.date_début}
            onChange={(event) => setForm((current) => ({ ...current, date_début: event.target.value }))}
            InputLabelProps={{ shrink: true }}
            fullWidth
          />
          <TextField
            label="Motif / observations"
            value={form.observations}
            onChange={(event) => setForm((current) => ({ ...current, observations: event.target.value }))}
            multiline
            minRows={2}
            fullWidth
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} disabled={saving}>Annuler</Button>
          <Button onClick={saveTrip} variant="contained" disabled={saving}>
            {saving ? 'Enregistrement…' : 'Créer le trajet'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default Trips;
