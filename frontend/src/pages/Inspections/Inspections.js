import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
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
import { driverService, maintenanceService, vehicleService } from '../../services/api';
import { useSocket } from '../../context/SocketContext';

const initialForm = () => ({
  vehicleId: '',
  driverId: '',
  kilométrage: '',
  carburant_level: '',
  tireState: '',
  brakeState: '',
  tirePressure: false,
  feux: {
    avant_gauche: false,
    avant_droit: false,
    arrière_gauche: false,
    arrière_droit: false,
    indicateurs: false,
    feu_recul: false
  },
  liquidChecks: {
    liquide_refroidisseur: false,
    liquide_frein: false,
    huile_moteur: false,
    ceintures_sécurité: false,
    rétroviseurs: false
  },
  problems: '',
  observations: '',
  statut_approbation: ''
});

const Inspections = () => {
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [inspections, setInspections] = useState([]);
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
      const [vehicleResponse, driverResponse, inspectionResponse] = await Promise.all([
        vehicleService.getAll(),
        driverService.getAll(),
        maintenanceService.getInspections()
      ]);
      setVehicles((vehicleResponse.data || []).filter((vehicle) => vehicle.type === 'VOITURE_SERVICE'));
      setDrivers((driverResponse.data || []).filter((driver) => driver.statut === 'actif'));
      setInspections(Array.isArray(inspectionResponse.data) ? inspectionResponse.data : []);
    } catch (requestError) {
      console.error('Erreur de chargement des inspections:', requestError);
      setError(requestError.response?.data?.error || 'Impossible de charger les inspections.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('inspection-created', loadData);
    return () => socket.off('inspection-created', loadData);
  }, [socket, loadData]);

  const saveInspection = async () => {
    if (
      !form.vehicleId || !form.driverId || !form.carburant_level ||
      !form.tireState || !form.brakeState || !form.statut_approbation
    ) {
      setError('Renseigne la voiture, le conducteur, l’état des pneus/freins, le carburant et la décision.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await maintenanceService.createInspection({
        vehicleId: form.vehicleId,
        driverId: form.driverId,
        kilométrage: form.kilométrage === '' ? undefined : Number(form.kilométrage),
        carburant_level: form.carburant_level,
        pneus: { état: form.tireState, pression_ok: form.tirePressure },
        freins: { état: form.brakeState },
        feux: form.feux,
        ...form.liquidChecks,
        problèmes_détectés: form.problems.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
        observations_générales: form.observations,
        statut_approbation: form.statut_approbation
      });
      setDialogOpen(false);
      setForm(initialForm());
      setNotice('Inspection enregistrée.');
      await loadData();
    } catch (requestError) {
      console.error('Erreur d’enregistrement de l’inspection:', requestError);
      setError(requestError.response?.data?.error || 'Impossible d’enregistrer cette inspection.');
    } finally {
      setSaving(false);
    }
  };

  const driverName = (driver) => driver && typeof driver === 'object'
    ? [driver.prénom, driver.nom].filter(Boolean).join(' ')
    : drivers.find((item) => item._id === driver)?.nom || 'Conducteur inconnu';

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={700}>Inspection avant départ</Typography>
          <Typography color="text.secondary">Consigne l’état du véhicule, le conducteur et les problèmes constatés.</Typography>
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
          Nouvelle inspection
        </Button>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" onClose={() => setNotice('')} sx={{ mb: 2 }}>{notice}</Alert>}

      <TableContainer component={Paper} sx={{ borderRadius: 3 }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Voiture</TableCell>
              <TableCell>Conducteur</TableCell>
              <TableCell>Odomètre</TableCell>
              <TableCell>Problèmes</TableCell>
              <TableCell>Décision</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {!loading && inspections.length === 0 && (
              <TableRow><TableCell colSpan={6} align="center">Aucune inspection enregistrée.</TableCell></TableRow>
            )}
            {inspections.map((inspection) => (
              <TableRow key={inspection._id} hover>
                <TableCell>{inspection.date ? new Date(inspection.date).toLocaleString() : '—'}</TableCell>
                <TableCell>{inspection.vehicleId?.registration_number || 'Voiture inconnue'}</TableCell>
                <TableCell>{driverName(inspection.driverId)}</TableCell>
                <TableCell>{inspection.kilométrage == null ? '—' : `${inspection.kilométrage} km`}</TableCell>
                <TableCell>{inspection.problèmes_détectés?.length || 0}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    color={inspection.statut_approbation === 'approuvé' ? 'success' : 'warning'}
                    label={inspection.statut_approbation}
                  />
                </TableCell>
              </TableRow>
            ))}
            {loading && <TableRow><TableCell colSpan={6} align="center">Chargement des inspections…</TableCell></TableRow>}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Nouvelle inspection</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '12px !important' }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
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
              label="Kilométrage"
              type="number"
              inputProps={{ min: 0 }}
              value={form.kilométrage}
              onChange={(event) => setForm((current) => ({ ...current, kilométrage: event.target.value }))}
            />
            <FormControl fullWidth>
              <InputLabel>Niveau de carburant</InputLabel>
              <Select
                value={form.carburant_level}
                label="Niveau de carburant"
                onChange={(event) => setForm((current) => ({ ...current, carburant_level: event.target.value }))}
              >
                <MenuItem value="plein">Plein</MenuItem>
                <MenuItem value="bon">Bon</MenuItem>
                <MenuItem value="faible">Faible</MenuItem>
              </Select>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel>État des pneus</InputLabel>
              <Select
                value={form.tireState}
                label="État des pneus"
                onChange={(event) => setForm((current) => ({ ...current, tireState: event.target.value }))}
              >
                <MenuItem value="bon">Bon</MenuItem>
                <MenuItem value="usé">Usé</MenuItem>
                <MenuItem value="endommagé">Endommagé</MenuItem>
              </Select>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel>État des freins</InputLabel>
              <Select
                value={form.brakeState}
                label="État des freins"
                onChange={(event) => setForm((current) => ({ ...current, brakeState: event.target.value }))}
              >
                <MenuItem value="bon">Bon</MenuItem>
                <MenuItem value="faible">Faible</MenuItem>
                <MenuItem value="défaillant">Défaillant</MenuItem>
              </Select>
            </FormControl>
          </Box>

          <FormControlLabel
            control={(
              <Checkbox
                checked={form.tirePressure}
                onChange={(event) => setForm((current) => ({ ...current, tirePressure: event.target.checked }))}
              />
            )}
            label="Pression des pneus vérifiée et correcte"
          />
          <Typography variant="subtitle2">Éléments vérifiés</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' } }}>
            {[
              ['avant_gauche', 'Feu avant gauche'],
              ['avant_droit', 'Feu avant droit'],
              ['arrière_gauche', 'Feu arrière gauche'],
              ['arrière_droit', 'Feu arrière droit'],
              ['indicateurs', 'Clignotants'],
              ['feu_recul', 'Feu de recul']
            ].map(([key, label]) => (
              <FormControlLabel
                key={key}
                control={(
                  <Checkbox
                    checked={form.feux[key]}
                    onChange={(event) => setForm((current) => ({
                      ...current,
                      feux: { ...current.feux, [key]: event.target.checked }
                    }))}
                  />
                )}
                label={label}
              />
            ))}
            {[
              ['liquide_refroidisseur', 'Liquide refroidissement'],
              ['liquide_frein', 'Liquide de frein'],
              ['huile_moteur', 'Huile moteur'],
              ['ceintures_sécurité', 'Ceintures'],
              ['rétroviseurs', 'Rétroviseurs']
            ].map(([key, label]) => (
              <FormControlLabel
                key={key}
                control={(
                  <Checkbox
                    checked={form.liquidChecks[key]}
                    onChange={(event) => setForm((current) => ({
                      ...current,
                      liquidChecks: { ...current.liquidChecks, [key]: event.target.checked }
                    }))}
                  />
                )}
                label={label}
              />
            ))}
          </Box>
          <TextField
            label="Problèmes détectés (un par ligne)"
            value={form.problems}
            onChange={(event) => setForm((current) => ({ ...current, problems: event.target.value }))}
            multiline
            minRows={2}
          />
          <TextField
            label="Observations"
            value={form.observations}
            onChange={(event) => setForm((current) => ({ ...current, observations: event.target.value }))}
            multiline
            minRows={2}
          />
          <FormControl fullWidth>
            <InputLabel>Décision de départ</InputLabel>
            <Select
              value={form.statut_approbation}
              label="Décision de départ"
              onChange={(event) => setForm((current) => ({ ...current, statut_approbation: event.target.value }))}
            >
              <MenuItem value="approuvé">Approuvé</MenuItem>
              <MenuItem value="conditionnel">Approuvé sous condition</MenuItem>
              <MenuItem value="rejeté">Départ refusé</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} disabled={saving}>Annuler</Button>
          <Button onClick={saveInspection} variant="contained" disabled={saving}>
            {saving ? 'Enregistrement…' : 'Enregistrer l’inspection'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default Inspections;
