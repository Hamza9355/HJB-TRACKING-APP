import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  TextField,
  Typography
} from '@mui/material';
import { DirectionsCarOutlined, OpenInNewOutlined, RefreshOutlined } from '@mui/icons-material';
import { iccarService, vehicleService } from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import 'leaflet/dist/leaflet.css';
import './TrackingMap.css';

const defaultCenter = [33.9716, -6.8498];
const weekdays = [
  { day: 1, label: 'Lun' },
  { day: 2, label: 'Mar' },
  { day: 3, label: 'Mer' },
  { day: 4, label: 'Jeu' },
  { day: 5, label: 'Ven' },
  { day: 6, label: 'Sam' },
  { day: 0, label: 'Dim' }
];
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}[character]));

const createVehicleIcon = (vehicle) => {
  const registration = escapeHtml(vehicle.registration_number || 'Voiture');
  const speed = vehicle.iccar?.speedKmh == null
    ? 'Vitesse —'
    : `${escapeHtml(vehicle.iccar.speedKmh)} km/h`;

  return L.divIcon({
    className: 'iccar-live-marker-wrapper',
    html: `<span class="iccar-live-marker"><span class="iccar-live-marker-car" aria-hidden="true">🚘</span><span class="iccar-live-marker-label"><strong>${registration}</strong><small>${speed}</small></span></span>`,
    iconSize: [190, 48],
    iconAnchor: [20, 24],
  });
};

const getPosition = (vehicle) => {
  const latitude = Number(vehicle.location?.latitude);
  const longitude = Number(vehicle.location?.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude === 0 && longitude === 0) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
  return [latitude, longitude];
};

const MapViewport = ({ locatedVehicles, selectedVehicleId }) => {
  const map = useMap();
  const positionsKey = locatedVehicles
    .map(({ vehicle, position }) => `${vehicle._id}:${position.join(',')}`)
    .join('|');
  const selectedPositionKey = locatedVehicles
    .find(({ vehicle }) => vehicle._id === selectedVehicleId)?.position.join(',') || '';

  useEffect(() => {
    const positions = positionsKey
      ? positionsKey.split('|').map((entry) => entry.split(':')[1].split(',').map(Number))
      : [];
    if (selectedPositionKey) {
      const selectedPosition = selectedPositionKey.split(',').map(Number);
      map.flyTo(selectedPosition, Math.max(map.getZoom(), 12), { duration: 0.4 });
    } else if (positions.length > 1) {
      map.fitBounds(L.latLngBounds(positions), {
        padding: [40, 40],
        maxZoom: 9,
      });
    } else if (positions.length === 1) {
      map.setView(positions[0], 12);
    }
  }, [map, positionsKey, selectedPositionKey]);

  return null;
};

const MapCenterPicker = ({ enabled, onPick }) => {
  useMapEvents({
    click(event) {
      if (enabled) onPick(event.latlng);
    }
  });
  return null;
};

const getStatusColor = (status) => {
  const value = String(status || '').toLocaleLowerCase();
  if (value.includes('ligne') || value.includes('connect')) return 'success';
  if (value.includes('arrêt') || value.includes('arret')) return 'warning';
  return 'default';
};

const TrackingMap = () => {
  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState(null);
  const [mapType, setMapType] = useState('satellite');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [syncStatus, setSyncStatus] = useState(null);
  const [geofenceDialogOpen, setGeofenceDialogOpen] = useState(false);
  const [geofenceDraft, setGeofenceDraft] = useState(null);
  const [pickingCenter, setPickingCenter] = useState(false);
  const [savingGeofence, setSavingGeofence] = useState(false);
  const [liveGeofenceAlert, setLiveGeofenceAlert] = useState(null);
  const [monitoringDialogOpen, setMonitoringDialogOpen] = useState(false);
  const [monitoringDraft, setMonitoringDraft] = useState(null);
  const [savingMonitoring, setSavingMonitoring] = useState(false);
  const { socket, isConnected } = useSocket();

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
      console.error('Erreur lors du chargement des positions:', requestError);
      setError('Impossible de charger les positions des voitures.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVehicles();
  }, [loadVehicles]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('iccar-telemetry-updated', loadVehicles);
    socket.on('vehicle-updated', loadVehicles);
    socket.on('vehicle-added', loadVehicles);
    const handleSyncCompleted = (status) => {
      setSyncStatus(status);
      setVehicles((current) => current.map((vehicle) => (
        vehicle.iccar
          ? { ...vehicle, iccar: { ...vehicle.iccar, lastSyncedAt: status.lastSyncAt } }
          : vehicle
      )));
    };
    const handleNewAlert = (alert) => {
      if (alert.ruleCode === 'ICCAR_GEOFENCE_EXIT') setLiveGeofenceAlert(alert);
    };
    const handleAlertUpdated = (alert) => {
      if (alert.ruleCode === 'ICCAR_GEOFENCE_EXIT' && alert.résolu) {
        setLiveGeofenceAlert((current) => (
          current?._id === alert._id ? null : current
        ));
      }
    };
    socket.on('iccar-sync-completed', handleSyncCompleted);
    socket.on('new_alert', handleNewAlert);
    socket.on('alert-updated', handleAlertUpdated);
    return () => {
      socket.off('iccar-telemetry-updated', loadVehicles);
      socket.off('vehicle-updated', loadVehicles);
      socket.off('vehicle-added', loadVehicles);
      socket.off('iccar-sync-completed', handleSyncCompleted);
      socket.off('new_alert', handleNewAlert);
      socket.off('alert-updated', handleAlertUpdated);
    };
  }, [socket, loadVehicles]);

  useEffect(() => {
    if (isConnected) return undefined;
    const refreshTimer = window.setInterval(loadVehicles, 1000);
    return () => window.clearInterval(refreshTimer);
  }, [isConnected, loadVehicles]);

  const locatedVehicles = useMemo(() => vehicles
    .map((vehicle) => ({ vehicle, position: getPosition(vehicle) }))
    .filter(({ position }) => position), [vehicles]);
  const selectedVehicle = vehicles.find((vehicle) => vehicle._id === selectedVehicleId);
  const selectedPosition = selectedVehicle ? getPosition(selectedVehicle) : null;
  const selectedGeofence = selectedVehicle?.geofence;
  const geofenceDraftIsValid = geofenceDraft &&
    geofenceDraft.latitude !== '' &&
    geofenceDraft.longitude !== '' &&
    geofenceDraft.radiusKm !== '' &&
    Number.isFinite(Number(geofenceDraft.latitude)) &&
    Number.isFinite(Number(geofenceDraft.longitude)) &&
    Number.isFinite(Number(geofenceDraft.radiusKm)) &&
    Number(geofenceDraft.latitude) >= -90 &&
    Number(geofenceDraft.latitude) <= 90 &&
    Number(geofenceDraft.longitude) >= -180 &&
    Number(geofenceDraft.longitude) <= 180 &&
    Number(geofenceDraft.radiusKm) >= 0.1 &&
    Number(geofenceDraft.radiusKm) <= 1000;
  const monitoringDraftIsValid = monitoringDraft &&
    Number.isInteger(Number(monitoringDraft.speedLimitKmh)) &&
    Number(monitoringDraft.speedLimitKmh) >= 20 &&
    Number(monitoringDraft.speedLimitKmh) <= 200 &&
    Number.isInteger(Number(monitoringDraft.idleAlertMinutes)) &&
    Number(monitoringDraft.idleAlertMinutes) >= 1 &&
    Number(monitoringDraft.idleAlertMinutes) <= 240 &&
    Number.isInteger(Number(monitoringDraft.connectionAlertMinutes)) &&
    Number(monitoringDraft.connectionAlertMinutes) >= 1 &&
    Number(monitoringDraft.connectionAlertMinutes) <= 1440 &&
    Array.isArray(monitoringDraft.allowedDays) &&
    (monitoringDraft.allowedDays.length === 0 || (
      monitoringDraft.allowedStartTime !== monitoringDraft.allowedEndTime &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(monitoringDraft.allowedStartTime) &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(monitoringDraft.allowedEndTime)
    ));
  const syncAgeSeconds = syncStatus?.lastSyncAt
    ? Math.max(0, Math.floor((Date.now() - new Date(syncStatus.lastSyncAt).getTime()) / 1000))
    : null;
  const isCollectorConnected = syncStatus?.status === 'connected' &&
    syncAgeSeconds <= (syncStatus.staleAfterSeconds || 15);
  const tileUrl = mapType === 'satellite'
    ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
    : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
  const attribution = mapType === 'satellite'
    ? 'Tiles &copy; Esri'
    : '&copy; OpenStreetMap contributors';

  const openGeofenceDialog = () => {
    if (!selectedVehicle) return;
    setError('');
    setSuccess('');
    setGeofenceDraft({
      name: selectedGeofence?.name || `Zone ${selectedVehicle.registration_number}`,
      latitude: String(selectedGeofence?.latitude ?? selectedPosition?.[0] ?? ''),
      longitude: String(selectedGeofence?.longitude ?? selectedPosition?.[1] ?? ''),
      radiusKm: String(selectedGeofence?.radiusKm ?? 5)
    });
    setGeofenceDialogOpen(true);
  };

  const openMonitoringDialog = () => {
    if (!selectedVehicle) return;
    const rules = selectedVehicle.monitoring || {};
    setMonitoringDraft({
      speedLimitKmh: String(rules.speedLimitKmh ?? 100),
      idleAlertMinutes: String(rules.idleAlertMinutes ?? 10),
      connectionAlertMinutes: String(rules.connectionAlertMinutes ?? 5),
      allowedDays: Array.isArray(rules.allowedDays) ? rules.allowedDays : [],
      allowedStartTime: rules.allowedStartTime || '08:00',
      allowedEndTime: rules.allowedEndTime || '18:00'
    });
    setMonitoringDialogOpen(true);
  };

  const saveMonitoring = async () => {
    if (!selectedVehicle || !monitoringDraftIsValid) return;
    setSavingMonitoring(true);
    setError('');
    setSuccess('');
    try {
      const response = await iccarService.saveMonitoring(selectedVehicle._id, {
        speedLimitKmh: Number(monitoringDraft.speedLimitKmh),
        idleAlertMinutes: Number(monitoringDraft.idleAlertMinutes),
        connectionAlertMinutes: Number(monitoringDraft.connectionAlertMinutes),
        allowedDays: monitoringDraft.allowedDays,
        allowedStartTime: monitoringDraft.allowedStartTime,
        allowedEndTime: monitoringDraft.allowedEndTime
      });
      const updatedVehicle = response.data?.vehicle;
      if (!updatedVehicle) throw new Error('Réponse de sauvegarde des règles invalide.');
      setVehicles((current) => current.map((vehicle) => (
        vehicle._id === updatedVehicle._id ? updatedVehicle : vehicle
      )));
      setMonitoringDialogOpen(false);
      setSuccess(`Règles de surveillance enregistrées pour ${updatedVehicle.registration_number}.`);
    } catch (requestError) {
      console.error('Erreur lors de l’enregistrement des règles:', requestError);
      setError(requestError.response?.data?.error || requestError.message);
    } finally {
      setSavingMonitoring(false);
    }
  };

  const handleCenterPicked = (coordinates) => {
    setGeofenceDraft((current) => ({
      ...current,
      latitude: coordinates.lat.toFixed(6),
      longitude: coordinates.lng.toFixed(6)
    }));
    setPickingCenter(false);
    setGeofenceDialogOpen(true);
    setSuccess('Centre du périmètre sélectionné sur la carte.');
  };

  const saveGeofence = async () => {
    if (!selectedVehicle || !geofenceDraftIsValid) return;
    setSavingGeofence(true);
    setError('');
    setSuccess('');
    try {
      const response = await iccarService.saveGeofence(selectedVehicle._id, {
        name: geofenceDraft.name.trim(),
        latitude: Number(geofenceDraft.latitude),
        longitude: Number(geofenceDraft.longitude),
        radiusKm: Number(geofenceDraft.radiusKm)
      });
      const updatedVehicle = response.data?.vehicle;
      if (!updatedVehicle) throw new Error('Réponse de sauvegarde du périmètre invalide.');
      setVehicles((current) => current.map((vehicle) => (
        vehicle._id === updatedVehicle._id ? updatedVehicle : vehicle
      )));
      setGeofenceDialogOpen(false);
      setPickingCenter(false);
      setSuccess(`Périmètre enregistré pour ${updatedVehicle.registration_number}.`);
    } catch (requestError) {
      console.error('Erreur lors de l’enregistrement du périmètre:', requestError);
      setError(requestError.response?.data?.error || requestError.message);
    } finally {
      setSavingGeofence(false);
    }
  };

  const removeGeofence = async () => {
    if (!selectedVehicle || !selectedGeofence) return;
    setSavingGeofence(true);
    setError('');
    setSuccess('');
    try {
      const response = await iccarService.removeGeofence(selectedVehicle._id);
      const updatedVehicle = response.data?.vehicle;
      if (!updatedVehicle) throw new Error('Réponse de suppression du périmètre invalide.');
      setVehicles((current) => current.map((vehicle) => (
        vehicle._id === updatedVehicle._id ? updatedVehicle : vehicle
      )));
      setSuccess(`Périmètre supprimé pour ${updatedVehicle.registration_number}.`);
    } catch (requestError) {
      console.error('Erreur lors de la suppression du périmètre:', requestError);
      setError(requestError.response?.data?.error || requestError.message);
    } finally {
      setSavingGeofence(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <Box className="page-container">
      <Box className="page-heading">
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Carte en temps réel</Typography>
          <Typography color="text.secondary">
            Positions fournies par icCar · {locatedVehicles.length}/{vehicles.length} voiture(s) localisée(s)
            {syncAgeSeconds !== null ? ` · synchronisée il y a ${syncAgeSeconds} s` : ''}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Chip
            size="small"
            label={isCollectorConnected ? 'icCar en direct' : 'icCar hors ligne'}
            color={isCollectorConnected ? 'success' : 'warning'}
          />
          <Chip
            size="small"
            label={isConnected ? 'Socket temps réel' : 'Actualisation API · 1 s'}
            color={isConnected ? 'success' : 'default'}
            variant={isConnected ? 'filled' : 'outlined'}
          />
          <Button variant={mapType === 'road' ? 'contained' : 'outlined'} onClick={() => setMapType('road')}>
            Plan
          </Button>
          <Button variant={mapType === 'satellite' ? 'contained' : 'outlined'} onClick={() => setMapType('satellite')}>
            Satellite
          </Button>
          <Button variant="outlined" startIcon={<RefreshOutlined />} onClick={loadVehicles}>
            Actualiser
          </Button>
        </Box>
      </Box>

      {error && <Card className="content-card"><CardContent sx={{ color: 'error.main' }}>{error}</CardContent></Card>}
      {liveGeofenceAlert && (
        <Alert severity="error" onClose={() => setLiveGeofenceAlert(null)}>
          {liveGeofenceAlert.titre} — {liveGeofenceAlert.description}
        </Alert>
      )}
      {success && <Alert severity="success" onClose={() => setSuccess('')}>{success}</Alert>}
      {pickingCenter && (
        <Alert
          severity="info"
          action={<Button color="inherit" size="small" onClick={() => setPickingCenter(false)}>Annuler</Button>}
        >
          Cliquez sur la carte pour choisir le centre de la zone de {selectedVehicle?.registration_number}.
        </Alert>
      )}

      <Box className="fleet-map-layout">
        <Card className="content-card map-vehicle-list">
          <CardContent>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
              Véhicules ({vehicles.length})
            </Typography>
            {vehicles.length === 0 ? (
              <div className="empty-state">Aucune voiture enregistrée.</div>
            ) : vehicles.map((vehicle) => {
              const position = getPosition(vehicle);
              const isSelected = selectedVehicle?._id === vehicle._id;
              const status = vehicle.iccar?.status || 'En attente';
              return (
                <button
                  type="button"
                  key={vehicle._id}
                  className={`map-vehicle-row ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedVehicleId(vehicle._id)}
                >
                  <span className="map-car-icon"><DirectionsCarOutlined /></span>
                  <span className="map-vehicle-info">
                    <strong>{vehicle.registration_number}</strong>
                    <small>
                      {vehicle.iccar?.speedKmh == null ? '—' : `${vehicle.iccar.speedKmh} km/h`}
                      {' · '}
                      {position ? status : 'Sans position GPS'}
                    </small>
                    <small>
                      Carburant {vehicle.iccar?.fuelPercent == null ? '—' : `${vehicle.iccar.fuelPercent}%`}
                      {' · '}
                      Odomètre {vehicle.iccar?.odometerKm == null ? '—' : `${vehicle.iccar.odometerKm} km`}
                    </small>
                    {vehicle.geofence && (
                      <>
                        <small>Zone : {vehicle.geofence.name} · rayon {vehicle.geofence.radiusKm} km</small>
                        <small className={vehicle.geofence.isOutside ? 'geofence-outside' : ''}>
                          {vehicle.geofence.isOutside ? 'Alerte hors périmètre' : 'Surveillance du périmètre active'}
                        </small>
                      </>
                    )}
                  </span>
                  <Chip size="small" color={getStatusColor(status)} label={status} />
                </button>
              );
            })}
            {selectedVehicle && (
              <Box className="map-selected-details">
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  {selectedVehicle.registration_number} · Données icCar
                </Typography>
                <Typography variant="body2">
                  État : {selectedVehicle.iccar?.status || '—'}
                </Typography>
                <Typography variant="body2">
                  Vitesse : {selectedVehicle.iccar?.speedKmh == null ? '—' : `${selectedVehicle.iccar.speedKmh} km/h`}
                </Typography>
                <Typography variant="body2">
                  Carburant : {selectedVehicle.iccar?.fuelPercent == null ? 'Non transmis' : `${selectedVehicle.iccar.fuelPercent} %`}
                </Typography>
                <Typography variant="body2">
                  Quantité : {selectedVehicle.iccar?.fuelQuantity == null ? '—' : `${selectedVehicle.iccar.fuelQuantity} L`}
                </Typography>
                <Typography variant="body2">
                  Prix carburant : {selectedVehicle.iccar?.fuelPrice == null ? '—' : selectedVehicle.iccar.fuelPrice}
                </Typography>
                <Typography variant="body2">
                  Distance : {selectedVehicle.iccar?.distanceKm == null ? '—' : `${selectedVehicle.iccar.distanceKm} km`}
                </Typography>
                <Typography variant="body2">
                  Odomètre : {selectedVehicle.iccar?.odometerKm == null ? '—' : `${selectedVehicle.iccar.odometerKm} km`}
                </Typography>
                <Typography variant="body2">
                  Moteur : {selectedVehicle.iccar?.engineOn == null
                    ? '—'
                    : selectedVehicle.iccar.engineOn ? 'Allumé' : 'Éteint'}
                </Typography>
                {selectedPosition && (
                  <Typography variant="body2">
                    Position : {selectedPosition[0]}, {selectedPosition[1]}
                  </Typography>
                )}
                <Typography variant="caption">
                  Donnée reçue : {selectedVehicle.iccar?.lastConnectedAt
                    ? new Date(selectedVehicle.iccar.lastConnectedAt).toLocaleString()
                    : 'date indisponible'}
                </Typography>
                <Typography variant="body2">
                  Zone autorisée : {selectedGeofence
                    ? `${selectedGeofence.name} · rayon ${selectedGeofence.radiusKm} km, alerte au-delà de ${selectedGeofence.radiusKm + 10} km`
                    : 'Aucune zone configurée'}
                </Typography>
                <Typography variant="body2">
                  Vitesse max : {selectedVehicle.monitoring?.speedLimitKmh ?? 100} km/h ·
                  ralenti : {selectedVehicle.monitoring?.idleAlertMinutes ?? 10} min ·
                  perte icCar : {selectedVehicle.monitoring?.connectionAlertMinutes ?? 5} min
                </Typography>
                {selectedVehicle.monitoring?.allowedDays?.length > 0 && (
                  <Typography variant="body2">
                    Horaires surveillés : {selectedVehicle.monitoring.allowedStartTime}–{selectedVehicle.monitoring.allowedEndTime}
                  </Typography>
                )}
                {selectedGeofence?.isOutside && (
                  <Chip size="small" color="error" label="Alerte de sortie active" />
                )}
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Button size="small" variant="outlined" onClick={openGeofenceDialog} disabled={savingGeofence}>
                    {selectedGeofence ? 'Modifier le périmètre' : 'Définir un périmètre'}
                  </Button>
                  {selectedGeofence && (
                    <Button size="small" color="error" onClick={removeGeofence} disabled={savingGeofence}>
                      Supprimer le périmètre
                    </Button>
                  )}
                  <Button size="small" variant="outlined" onClick={openMonitoringDialog}>
                    Règles d’alerte
                  </Button>
                </Box>
                {selectedPosition && (
                  <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
                    <Button
                      size="small"
                      endIcon={<OpenInNewOutlined />}
                      href={`https://www.google.com/maps?q=${selectedPosition.join(',')}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Google Maps
                    </Button>
                    <Button
                      size="small"
                      href={`https://waze.com/ul?ll=${selectedPosition.join(',')}&navigate=yes`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Waze
                    </Button>
                  </Box>
                )}
              </Box>
            )}
          </CardContent>
        </Card>

        <Card className="content-card map-card">
          <MapContainer
            center={locatedVehicles[0]?.position || defaultCenter}
            zoom={6}
            scrollWheelZoom
            className={pickingCenter ? 'geofence-map-picking' : ''}
          >
            <TileLayer url={tileUrl} attribution={attribution} />
            <MapViewport locatedVehicles={locatedVehicles} selectedVehicleId={selectedVehicleId} />
            <MapCenterPicker enabled={pickingCenter} onPick={handleCenterPicked} />
            {selectedGeofence && (
              <>
                <Circle
                  center={[selectedGeofence.latitude, selectedGeofence.longitude]}
                  radius={selectedGeofence.radiusKm * 1000}
                  pathOptions={{ color: '#1565c0', fillColor: '#42a5f5', fillOpacity: 0.12 }}
                  interactive={false}
                />
                <Circle
                  center={[selectedGeofence.latitude, selectedGeofence.longitude]}
                  radius={(selectedGeofence.radiusKm + 10) * 1000}
                  pathOptions={{ color: '#d32f2f', fillOpacity: 0, dashArray: '8 8' }}
                  interactive={false}
                />
              </>
            )}
            {pickingCenter && geofenceDraft?.latitude !== '' && geofenceDraft?.longitude !== '' && (
              <Circle
                center={[Number(geofenceDraft.latitude), Number(geofenceDraft.longitude)]}
                radius={Number(geofenceDraft.radiusKm || 5) * 1000}
                pathOptions={{ color: '#6a1b9a', fillColor: '#ab47bc', fillOpacity: 0.1 }}
                interactive={false}
              />
            )}
            {locatedVehicles.map(({ vehicle, position }) => (
              <Marker
                key={vehicle._id}
                position={position}
                icon={createVehicleIcon(vehicle)}
                eventHandlers={{ click: () => setSelectedVehicleId(vehicle._id) }}
              >
                <Popup>
                  <strong>{vehicle.registration_number}</strong>
                  <br />
                  {[vehicle.manufacturer, vehicle.model].filter(Boolean).join(' ')}
                  <br />
                  {vehicle.iccar?.speedKmh == null ? 'Vitesse inconnue' : `${vehicle.iccar.speedKmh} km/h`}
                  <br />
                  {vehicle.iccar?.status || 'État inconnu'}
                </Popup>
              </Marker>
            ))}
          </MapContainer>
          {locatedVehicles.length === 0 && (
            <div className="map-empty-overlay">
              <DirectionsCarOutlined />
              <strong>Aucune position disponible</strong>
              <span>Les voitures apparaîtront ici après réception des coordonnées icCar.</span>
            </div>
          )}
        </Card>
      </Box>

      <Dialog
        open={geofenceDialogOpen}
        onClose={() => !savingGeofence && setGeofenceDialogOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Zone autorisée — {selectedVehicle?.registration_number}</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '12px !important' }}>
            <Typography variant="body2" color="text.secondary">
              Définissez un centre sur la carte et un rayon autorisé. Une alerte partira seulement si la voiture dépasse ce rayon de plus de 10 km.
            </Typography>
            <TextField
              label="Nom du lieu"
              value={geofenceDraft?.name || ''}
              onChange={(event) => setGeofenceDraft((current) => ({ ...current, name: event.target.value }))}
              inputProps={{ maxLength: 100 }}
              fullWidth
            />
            <TextField
              label="Rayon autorisé (km)"
              type="number"
              value={geofenceDraft?.radiusKm || ''}
              onChange={(event) => setGeofenceDraft((current) => ({ ...current, radiusKm: event.target.value }))}
              inputProps={{ min: 0.1, max: 1000, step: 0.1 }}
              helperText={
                geofenceDraft?.radiusKm && Number(geofenceDraft.radiusKm) > 0
                  ? `Alerte au-delà de ${(Number(geofenceDraft.radiusKm) + 10).toFixed(1)} km du centre.`
                  : 'Rayon entre 0,1 et 1000 km.'
              }
              fullWidth
            />
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
              <TextField label="Latitude du centre" value={geofenceDraft?.latitude || ''} InputProps={{ readOnly: true }} />
              <TextField label="Longitude du centre" value={geofenceDraft?.longitude || ''} InputProps={{ readOnly: true }} />
            </Box>
            <Button
              variant="outlined"
              onClick={() => {
                setGeofenceDialogOpen(false);
                setPickingCenter(true);
              }}
            >
              Choisir le centre sur la carte
            </Button>
        </DialogContent>
        <DialogActions>
            <Button onClick={() => setGeofenceDialogOpen(false)} disabled={savingGeofence}>Annuler</Button>
            <Button onClick={saveGeofence} variant="contained" disabled={savingGeofence || !geofenceDraftIsValid}>
              {savingGeofence ? 'Enregistrement…' : 'Enregistrer la zone'}
            </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={monitoringDialogOpen}
        onClose={() => !savingMonitoring && setMonitoringDialogOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Règles de surveillance — {selectedVehicle?.registration_number}</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '12px !important' }}>
          <Typography variant="body2" color="text.secondary">
            Les alertes d’horaires restent inactives tant qu’aucun jour n’est sélectionné. Les heures sont interprétées en heure du Maroc.
          </Typography>
          <TextField
            label="Limite de vitesse (km/h)"
            type="number"
            value={monitoringDraft?.speedLimitKmh || ''}
            onChange={(event) => setMonitoringDraft((current) => ({ ...current, speedLimitKmh: event.target.value }))}
            inputProps={{ min: 20, max: 200, step: 1 }}
            helperText="Valeur initiale : 100 km/h. Alerte dès dépassement sur une mesure icCar fraîche."
          />
          <TextField
            label="Alerte moteur au ralenti (minutes)"
            type="number"
            value={monitoringDraft?.idleAlertMinutes || ''}
            onChange={(event) => setMonitoringDraft((current) => ({ ...current, idleAlertMinutes: event.target.value }))}
            inputProps={{ min: 1, max: 240, step: 1 }}
          />
          <TextField
            label="Alerte si icCar ne répond plus (minutes)"
            type="number"
            value={monitoringDraft?.connectionAlertMinutes || ''}
            onChange={(event) => setMonitoringDraft((current) => ({ ...current, connectionAlertMinutes: event.target.value }))}
            inputProps={{ min: 1, max: 1440, step: 1 }}
          />
          <Typography variant="subtitle2">Jours où la voiture est autorisée à rouler</Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap' }}>
            {weekdays.map(({ day, label }) => (
              <FormControlLabel
                key={day}
                label={label}
                control={(
                  <Checkbox
                    checked={Boolean(monitoringDraft?.allowedDays?.includes(day))}
                    onChange={(event) => setMonitoringDraft((current) => ({
                      ...current,
                      allowedDays: event.target.checked
                        ? [...current.allowedDays, day]
                        : current.allowedDays.filter((selectedDay) => selectedDay !== day)
                    }))}
                  />
                )}
              />
            ))}
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
            <TextField
              label="Début autorisé"
              type="time"
              value={monitoringDraft?.allowedStartTime || ''}
              onChange={(event) => setMonitoringDraft((current) => ({ ...current, allowedStartTime: event.target.value }))}
              InputLabelProps={{ shrink: true }}
              disabled={!monitoringDraft?.allowedDays?.length}
            />
            <TextField
              label="Fin autorisée"
              type="time"
              value={monitoringDraft?.allowedEndTime || ''}
              onChange={(event) => setMonitoringDraft((current) => ({ ...current, allowedEndTime: event.target.value }))}
              InputLabelProps={{ shrink: true }}
              disabled={!monitoringDraft?.allowedDays?.length}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMonitoringDialogOpen(false)} disabled={savingMonitoring}>Annuler</Button>
          <Button onClick={saveMonitoring} variant="contained" disabled={savingMonitoring || !monitoringDraftIsValid}>
            {savingMonitoring ? 'Enregistrement…' : 'Enregistrer les règles'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default TrackingMap;
