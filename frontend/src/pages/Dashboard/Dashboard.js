import React, { useCallback, useEffect, useState } from 'react';
import { Box, Card, CardContent, Grid, Typography } from '@mui/material';
import {
  BuildOutlined,
  DirectionsCarOutlined,
  GpsFixedOutlined,
  GroupOutlined,
  NotificationsActiveOutlined,
  WarningAmberOutlined,
} from '@mui/icons-material';
import { Link } from 'react-router-dom';
import { useSocket } from '../../context/SocketContext';
import { dashboardService } from '../../services/api';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import AlertCard from '../../components/Common/AlertCard';

const metrics = [
  { key: 'totalVehicles', label: 'Voitures de service', icon: DirectionsCarOutlined, color: '#00A8E0' },
  { key: 'trackedVehicles', label: 'Synchronisées récemment', icon: GpsFixedOutlined, color: '#1C9B72' },
  { key: 'openAlerts', label: 'Alertes à traiter', icon: NotificationsActiveOutlined, color: '#F26B38' },
  { key: 'maintenanceVehicles', label: 'En maintenance', icon: BuildOutlined, color: '#D99513' },
  { key: 'activeDrivers', label: 'Chauffeurs actifs', icon: GroupOutlined, color: '#7158C8' },
  { key: 'todayAlerts', label: 'Alertes aujourd’hui', icon: WarningAmberOutlined, color: '#C94444' },
];

const Dashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { socket, isConnected } = useSocket();

  const fetchDashboardData = useCallback(async () => {
    try {
      const response = await dashboardService.getOverview();
      setDashboardData(response.data);
      setError(null);
    } catch (requestError) {
      console.error('Erreur lors du chargement du tableau de bord:', requestError);
      setError('Impossible de charger le tableau de bord. Vérifie que le serveur est disponible.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('vehicle-added', fetchDashboardData);
    socket.on('vehicle-updated', fetchDashboardData);
    socket.on('vehicle-deleted', fetchDashboardData);
    socket.on('iccar-telemetry-updated', fetchDashboardData);
    socket.on('new_alert', fetchDashboardData);
    socket.on('alert-updated', fetchDashboardData);
    return () => {
      socket.off('vehicle-added', fetchDashboardData);
      socket.off('vehicle-updated', fetchDashboardData);
      socket.off('vehicle-deleted', fetchDashboardData);
      socket.off('iccar-telemetry-updated', fetchDashboardData);
      socket.off('new_alert', fetchDashboardData);
      socket.off('alert-updated', fetchDashboardData);
    };
  }, [socket, fetchDashboardData]);

  if (loading) return <LoadingSpinner />;

  const overview = dashboardData?.overview || {};
  const recentAlerts = dashboardData?.recentAlerts || [];

  return (
    <Box className="page-container">
      <Box className="page-heading">
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Vue d’ensemble de la flotte</Typography>
          <Typography color="text.secondary">
            État des voitures de service et télémétrie icCar
          </Typography>
        </Box>
        <Box className={`connection-indicator ${isConnected ? 'connected' : 'disconnected'}`}>
          <span />
          {isConnected ? 'Temps réel connecté' : 'Temps réel déconnecté'}
        </Box>
      </Box>

      {error && <AlertCard type="error" title="Connexion indisponible" message={error} />}

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        {metrics.map(({ key, label, icon: Icon, color }) => (
          <Grid item xs={12} sm={6} lg={4} key={key}>
            <Card className="metric-card">
              <CardContent className="metric-card-content">
                <Box>
                  <Typography color="text.secondary" variant="body2">{label}</Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700, mt: 1 }}>
                    {overview[key] ?? 0}
                  </Typography>
                </Box>
                <Box className="metric-icon" sx={{ color, backgroundColor: `${color}18` }}>
                  <Icon />
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={8}>
          <Card className="content-card">
            <CardContent>
              <Box className="section-heading">
                <Typography variant="h6" sx={{ fontWeight: 700 }}>Alertes ouvertes</Typography>
                <Link to="/alerts" className="text-link">Toutes les alertes</Link>
              </Box>
              {recentAlerts.length === 0 ? (
                <Box className="empty-state">Aucune alerte à traiter.</Box>
              ) : (
                <Box className="alert-list">
                  {recentAlerts.map((alert) => (
                    <Box className="alert-row" key={alert._id}>
                      <Box className={`severity-dot severity-${alert.sévérité || 'moyenne'}`} />
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography sx={{ fontWeight: 600 }} noWrap>{alert.titre}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {alert.vehicleId?.registration_number || 'Voiture inconnue'} · {alert.type}
                        </Typography>
                      </Box>
                      <Typography variant="caption" color="text.secondary">
                        {alert.date_création ? new Date(alert.date_création).toLocaleDateString() : '—'}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card className="content-card">
            <CardContent>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>État du parc</Typography>
              <Box className="fleet-status-row"><span>En service</span><strong>{overview.activeVehicles ?? 0}</strong></Box>
              <Box className="fleet-status-row"><span>En maintenance</span><strong>{overview.maintenanceVehicles ?? 0}</strong></Box>
              <Box className="fleet-status-row"><span>Hors service</span><strong>{overview.outOfServiceVehicles ?? 0}</strong></Box>
              <Box className="fleet-status-row"><span>Maintenance à planifier</span><strong>{overview.upcomingMaintenance ?? 0}</strong></Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default Dashboard;
