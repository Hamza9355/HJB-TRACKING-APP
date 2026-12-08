import React, { useCallback, useEffect, useState } from 'react';
import { Box, Button, Card, CardContent, Chip, Grid, Typography } from '@mui/material';
import { DirectionsCarOutlined, LocalGasStationOutlined, MapOutlined, SpeedOutlined } from '@mui/icons-material';
import { Link } from 'react-router-dom';
import { useSocket } from '../../context/SocketContext';
import { iccarService, vehicleService } from '../../services/api';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import AlertCard from '../../components/Common/AlertCard';

const RealTime = () => {
  const { socket, isConnected } = useSocket();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncStatus, setSyncStatus] = useState(null);
  const [now, setNow] = useState(Date.now());

  const loadVehicles = useCallback(async () => {
    try {
      const [vehicleResponse, statusResponse] = await Promise.all([
        vehicleService.getAll(),
        iccarService.getStatus(),
      ]);
      setVehicles(Array.isArray(vehicleResponse.data) ? vehicleResponse.data : []);
      setSyncStatus(statusResponse.data);
      setError('');
    } catch (requestError) {
      console.error('Erreur lors du chargement des données temps réel:', requestError);
      setError('Impossible de charger la télémétrie des voitures.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVehicles();
  }, [loadVehicles]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const handleSyncCompleted = useCallback((status) => {
    setSyncStatus(status);
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('connect', loadVehicles);
    socket.on('iccar-telemetry-updated', loadVehicles);
    socket.on('vehicle-updated', loadVehicles);
    socket.on('iccar-sync-completed', handleSyncCompleted);
    return () => {
      socket.off('connect', loadVehicles);
      socket.off('iccar-telemetry-updated', loadVehicles);
      socket.off('vehicle-updated', loadVehicles);
      socket.off('iccar-sync-completed', handleSyncCompleted);
    };
  }, [socket, loadVehicles, handleSyncCompleted]);

  useEffect(() => {
    if (isConnected) return undefined;
    const refreshTimer = window.setInterval(loadVehicles, 1000);
    return () => window.clearInterval(refreshTimer);
  }, [isConnected, loadVehicles]);

  if (loading) return <LoadingSpinner />;

  const lastSyncAt = syncStatus?.lastSyncAt ? new Date(syncStatus.lastSyncAt) : null;
  const syncAgeSeconds = lastSyncAt ? Math.max(0, Math.floor((now - lastSyncAt.getTime()) / 1000)) : null;
  const isCollectorConnected = syncStatus?.status === 'connected' &&
    syncAgeSeconds <= (syncStatus.staleAfterSeconds || 15);
  const syncLabel = isCollectorConnected
    ? 'Session icCar active'
    : syncStatus?.status === 'waiting'
      ? 'Collecteur en attente'
      : 'Données icCar périmées';

  return (
    <Box className="page-container">
      <Box className="page-heading">
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Suivi en temps réel</Typography>
          <Typography color="text.secondary">
            Données reçues depuis icCar
            {syncAgeSeconds !== null ? ` · dernière synchronisation il y a ${syncAgeSeconds} s` : ''}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Button
            component={Link}
            to="/map"
            variant="outlined"
            startIcon={<MapOutlined />}
          >
            Voir la carte live
          </Button>
          <Chip label={syncLabel} color={isCollectorConnected ? 'success' : 'warning'} />
          <Chip
            label={isConnected ? 'Temps réel connecté' : 'Temps réel déconnecté'}
            color={isConnected ? 'success' : 'default'}
            variant={isConnected ? 'filled' : 'outlined'}
          />
        </Box>
      </Box>

      {error && <AlertCard type="error" title="Erreur de télémétrie" message={error} />}
      {syncStatus?.unmatched > 0 && (
        <AlertCard
          type="warning"
          title="Voitures icCar non associées"
          message={`${syncStatus.unmatched} ligne(s) icCar ne correspondent à aucune immatriculation enregistrée.`}
        />
      )}

      {vehicles.length === 0 ? (
        <Card className="content-card"><CardContent className="empty-state">Ajoute d’abord une voiture de service pour afficher son suivi.</CardContent></Card>
      ) : (
        <Grid container spacing={2.5}>
          {vehicles.map((vehicle) => (
            <Grid item xs={12} md={6} xl={4} key={vehicle._id}>
              <Card className="content-card">
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <DirectionsCarOutlined color="primary" />
                      <Box>
                        <Typography sx={{ fontWeight: 700 }}>{vehicle.registration_number}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {[vehicle.manufacturer, vehicle.model].filter(Boolean).join(' ') || 'Voiture de service'}
                        </Typography>
                      </Box>
                    </Box>
                    <Chip size="small" label={vehicle.iccar?.status || 'Non synchronisée'} />
                  </Box>

                  <Grid container spacing={1.5}>
                    <Grid item xs={6}>
                      <Box className="fleet-status-row">
                        <span><SpeedOutlined fontSize="small" /> Vitesse</span>
                        <strong>{vehicle.iccar?.speedKmh == null ? '—' : `${vehicle.iccar.speedKmh} km/h`}</strong>
                      </Box>
                    </Grid>
                    <Grid item xs={6}>
                      <Box className="fleet-status-row">
                        <span><LocalGasStationOutlined fontSize="small" /> Carburant</span>
                        <strong>{vehicle.iccar?.fuelPercent == null ? '—' : `${vehicle.iccar.fuelPercent} %`}</strong>
                      </Box>
                    </Grid>
                    <Grid item xs={6}>
                      <Box className="fleet-status-row">
                        <span>Quantité carburant</span>
                        <strong>{vehicle.iccar?.fuelQuantity == null ? '—' : `${vehicle.iccar.fuelQuantity} L`}</strong>
                      </Box>
                    </Grid>
                    <Grid item xs={6}>
                      <Box className="fleet-status-row">
                        <span>Prix carburant</span>
                        <strong>{vehicle.iccar?.fuelPrice == null ? '—' : vehicle.iccar.fuelPrice}</strong>
                      </Box>
                    </Grid>
                    <Grid item xs={6}>
                      <Box className="fleet-status-row">
                        <span>Distance</span>
                        <strong>{vehicle.iccar?.distanceKm == null ? '—' : `${vehicle.iccar.distanceKm} km`}</strong>
                      </Box>
                    </Grid>
                    <Grid item xs={6}>
                      <Box className="fleet-status-row">
                        <span>Odomètre</span>
                        <strong>{vehicle.iccar?.odometerKm == null ? '—' : `${vehicle.iccar.odometerKm} km`}</strong>
                      </Box>
                    </Grid>
                    <Grid item xs={6}>
                      <Box className="fleet-status-row">
                        <span>Moteur</span>
                        <strong>{vehicle.iccar?.engineOn == null ? '—' : vehicle.iccar.engineOn ? 'Allumé' : 'Éteint'}</strong>
                      </Box>
                    </Grid>
                    <Grid item xs={12}>
                      <Box className="fleet-status-row">
                        <span>Position GPS</span>
                        <strong>
                          {vehicle.iccar?.latitude == null || vehicle.iccar?.longitude == null
                            ? '—'
                            : `${vehicle.iccar.latitude}, ${vehicle.iccar.longitude}`}
                        </strong>
                      </Box>
                    </Grid>
                  </Grid>
                  <Typography variant="caption" color="text.secondary">
                    Donnée icCar : {vehicle.iccar?.lastConnectedAt
                      ? new Date(vehicle.iccar.lastConnectedAt).toLocaleString()
                      : 'date indisponible'}
                    {' · '}
                    Synchronisée : {vehicle.iccar?.lastSyncedAt
                      ? new Date(vehicle.iccar.lastSyncedAt).toLocaleTimeString()
                      : 'en attente'}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
};

export default RealTime;
