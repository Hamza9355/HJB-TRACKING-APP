import React, { useCallback, useEffect, useState } from 'react';
import { Alert as MuiAlert, Box, Button, Card, CardContent, Chip, Grid, Typography } from '@mui/material';
import { CheckCircleOutline, DoneAllOutlined } from '@mui/icons-material';
import toast from 'react-hot-toast';
import { alertService } from '../../services/api';
import LoadingSpinner from '../../components/Common/LoadingSpinner';

const severityColor = {
  critique: 'error',
  élevée: 'error',
  moyenne: 'warning',
  basse: 'info',
};

const Alerts = () => {
  const [alerts, setAlerts] = useState([]);
  const [filter, setFilter] = useState('open');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAlerts = useCallback(async () => {
    try {
      const params = filter === 'all' ? {} : { résolu: filter === 'resolved' };
      const response = await alertService.getAll(params);
      setAlerts(Array.isArray(response.data) ? response.data : []);
      setError('');
    } catch (requestError) {
      console.error('Erreur lors du chargement des alertes:', requestError);
      setError('Impossible de charger les alertes.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const handleResolve = async (alert) => {
    try {
      await alertService.resolve(alert._id, 'Traitée depuis SFED-TRAKING');
      toast.success('Alerte marquée comme traitée.');
      await loadAlerts();
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Impossible de traiter cette alerte.');
    }
  };

  const handleMarkRead = async (alert) => {
    try {
      await alertService.markAsRead(alert._id);
      await loadAlerts();
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Impossible de marquer cette alerte comme lue.');
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <Box className="page-container">
      <Box className="page-heading">
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Alertes de la flotte</Typography>
          <Typography color="text.secondary">Anomalies de vitesse, carburant, maintenance et état des voitures.</Typography>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {[
            ['open', 'À traiter'],
            ['all', 'Toutes'],
            ['resolved', 'Traitées'],
          ].map(([value, label]) => (
            <Button
              key={value}
              variant={filter === value ? 'contained' : 'outlined'}
              onClick={() => {
                setLoading(true);
                setFilter(value);
              }}
            >
              {label}
            </Button>
          ))}
        </Box>
      </Box>

      {error && <MuiAlert severity="error" sx={{ mb: 2 }}>{error}</MuiAlert>}
      {alerts.length === 0 ? (
        <Card className="content-card"><CardContent className="empty-state">Aucune alerte dans cette vue.</CardContent></Card>
      ) : (
        <Grid container spacing={2}>
          {alerts.map((alert) => (
            <Grid item xs={12} lg={6} key={alert._id}>
              <Card className="content-card">
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="h6" sx={{ fontWeight: 700 }}>{alert.titre}</Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        {alert.vehicleId?.registration_number || 'Voiture inconnue'}
                        {alert.vehicleId?.manufacturer ? ` · ${alert.vehicleId.manufacturer} ${alert.vehicleId.model || ''}` : ''}
                      </Typography>
                    </Box>
                    <Chip
                      size="small"
                      color={severityColor[alert.sévérité] || 'default'}
                      label={alert.sévérité || 'moyenne'}
                    />
                  </Box>
                  {alert.description && <Typography sx={{ mt: 2 }}>{alert.description}</Typography>}
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1.5 }}>
                    {alert.type} · {alert.date_création ? new Date(alert.date_création).toLocaleString() : 'Date inconnue'}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1, mt: 2, flexWrap: 'wrap' }}>
                    {!alert.résolu && (
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={<CheckCircleOutline />}
                        onClick={() => handleResolve(alert)}
                      >
                        Marquer traitée
                      </Button>
                    )}
                    {!alert.lu && (
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<DoneAllOutlined />}
                        onClick={() => handleMarkRead(alert)}
                      >
                        Marquer comme lue
                      </Button>
                    )}
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
};

export default Alerts;
