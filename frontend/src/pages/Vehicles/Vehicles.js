import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  Grid,
  IconButton,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { Add as AddIcon, Delete as DeleteIcon, Edit as EditIcon } from '@mui/icons-material';
import toast from 'react-hot-toast';
import { vehicleService } from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import AlertCard from '../../components/Common/AlertCard';
import DataTable from '../../components/Common/DataTable';
import VehicleForm from './VehicleForm';

const statusLabels = {
  ACTIF: 'En service',
  MAINTENANCE: 'En maintenance',
  HORS_SERVICE: 'Hors service',
};

const Vehicles = () => {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const { socket } = useSocket();

  const fetchVehicles = useCallback(async () => {
    try {
      setLoading(true);
      const response = await vehicleService.getAll(statusFilter ? { status: statusFilter } : {});
      setVehicles(Array.isArray(response.data) ? response.data : []);
      setError(null);
    } catch (requestError) {
      console.error('Erreur lors de la récupération des voitures:', requestError);
      setError('Impossible de charger les voitures de service.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('vehicle-added', fetchVehicles);
    socket.on('vehicle-updated', fetchVehicles);
    socket.on('vehicle-deleted', fetchVehicles);
    socket.on('iccar-telemetry-updated', fetchVehicles);
    return () => {
      socket.off('vehicle-added', fetchVehicles);
      socket.off('vehicle-updated', fetchVehicles);
      socket.off('vehicle-deleted', fetchVehicles);
      socket.off('iccar-telemetry-updated', fetchVehicles);
    };
  }, [socket, fetchVehicles]);

  const visibleVehicles = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return vehicles;
    return vehicles.filter((vehicle) => [
      vehicle.registration_number,
      vehicle.manufacturer,
      vehicle.model,
    ].some((value) => String(value || '').toLocaleLowerCase().includes(query)));
  }, [vehicles, search]);

  const handleOpenDialog = (vehicle = null) => {
    setEditingVehicle(vehicle);
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingVehicle(null);
  };

  const handleFormSubmit = async (formData) => {
    try {
      const carData = { ...formData, type: 'VOITURE_SERVICE' };
      if (editingVehicle) {
        await vehicleService.update(editingVehicle._id, carData);
        toast.success('Voiture mise à jour.');
      } else {
        await vehicleService.create(carData);
        toast.success('Voiture ajoutée.');
      }
      handleCloseDialog();
      await fetchVehicles();
    } catch (requestError) {
      toast.error(requestError.response?.data?.error || 'Impossible d’enregistrer la voiture.');
    }
  };

  const handleDelete = async (vehicle) => {
    if (!window.confirm(`Supprimer la voiture ${vehicle.registration_number} ?`)) return;
    try {
      await vehicleService.delete(vehicle._id);
      toast.success('Voiture supprimée.');
      await fetchVehicles();
    } catch (requestError) {
      toast.error(requestError.response?.data?.error || 'Impossible de supprimer la voiture.');
    }
  };

  if (loading && vehicles.length === 0) return <LoadingSpinner />;

  const columns = [
    { id: 'registration_number', label: 'Immatriculation' },
    { id: 'model', label: 'Voiture' },
    { id: 'status', label: 'État flotte' },
    { id: 'iccarStatus', label: 'État icCar' },
    { id: 'speed', label: 'Vitesse' },
    { id: 'distance', label: 'Distance' },
    { id: 'odometer', label: 'Odomètre' },
    { id: 'fuel', label: 'Carburant' },
    { id: 'engine', label: 'Moteur' },
    { id: 'lastConnected', label: 'Dernière donnée' },
    { id: 'actions', label: 'Actions' },
  ];

  const rows = visibleVehicles.map((vehicle) => ({
    ...vehicle,
    model: [vehicle.manufacturer, vehicle.model].filter(Boolean).join(' ') || '—',
    status: statusLabels[vehicle.status] || vehicle.status || '—',
    iccarStatus: vehicle.iccar?.status || 'Non synchronisée',
    speed: vehicle.iccar?.speedKmh == null ? '—' : `${vehicle.iccar.speedKmh} km/h`,
    distance: vehicle.iccar?.distanceKm == null ? '—' : `${vehicle.iccar.distanceKm} km`,
    odometer: vehicle.iccar?.odometerKm == null ? '—' : `${vehicle.iccar.odometerKm} km`,
    fuel: vehicle.iccar?.fuelQuantity != null
      ? `${vehicle.iccar.fuelQuantity} L`
      : vehicle.iccar?.fuelPercent != null
        ? `${vehicle.iccar.fuelPercent} %`
        : 'Non transmis par icCar',
    engine: vehicle.iccar?.engineOn == null ? '—' : vehicle.iccar.engineOn ? 'Allumé' : 'Éteint',
    lastConnected: vehicle.iccar?.lastConnectedAt
      ? new Date(vehicle.iccar.lastConnectedAt).toLocaleString()
      : '—',
    actions: (
      <Box sx={{ display: 'flex', gap: 0.5 }}>
        <IconButton aria-label="Modifier" size="small" onClick={() => handleOpenDialog(vehicle)}>
          <EditIcon fontSize="small" />
        </IconButton>
        <IconButton aria-label="Supprimer" size="small" color="error" onClick={() => handleDelete(vehicle)}>
          <DeleteIcon fontSize="small" />
        </IconButton>
      </Box>
    ),
  }));

  return (
    <Box className="page-container">
      <Box className="page-heading">
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Voitures de service</Typography>
          <Typography color="text.secondary">
            {visibleVehicles.length} voiture(s) affichée(s) sur {vehicles.length}
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpenDialog()}>
          Ajouter une voiture
        </Button>
      </Box>

      {error && <AlertCard type="error" title="Erreur" message={error} />}

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={7} md={5}>
          <TextField
            fullWidth
            label="Rechercher une voiture"
            placeholder="Immatriculation, marque ou modèle"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            size="small"
          />
        </Grid>
        <Grid item xs={12} sm={5} md={3}>
          <TextField
            select
            fullWidth
            label="Statut"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            size="small"
          >
            <MenuItem value="">Tous les statuts</MenuItem>
            <MenuItem value="ACTIF">En service</MenuItem>
            <MenuItem value="MAINTENANCE">En maintenance</MenuItem>
            <MenuItem value="HORS_SERVICE">Hors service</MenuItem>
          </TextField>
        </Grid>
      </Grid>

      <DataTable columns={columns} data={rows} loading={loading} />

      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <VehicleForm vehicle={editingVehicle} onSubmit={handleFormSubmit} onCancel={handleCloseDialog} />
      </Dialog>
    </Box>
  );
};

export default Vehicles;
