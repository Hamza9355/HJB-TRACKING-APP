import React, { useEffect, useState } from 'react';
import {
  Container,
  Grid,
  Card,
  CardContent,
  CardHeader,
  Typography,
  Box,
  Alert,
  CircularProgress,
  Chip,
  Paper,
  LinearProgress,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Divider
} from '@mui/material';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ScatterChart,
  Scatter
} from 'recharts';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import ErrorIcon from '@mui/icons-material/Error';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningIcon from '@mui/icons-material/Warning';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TimelineIcon from '@mui/icons-material/Timeline';
import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

export default function ProDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 60000); // Rafraîchir chaque minute
    return () => clearInterval(interval);
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [analysisRes, performanceRes] = await Promise.all([
        axios.get(`${API_URL}/analysis/performance-overview`),
        axios.get(`${API_URL}/analysis/anomalies`)
      ]);

      setData(analysisRes.data);
      setAlerts(performanceRes.data.anomalies || []);
    } catch (error) {
      console.error('Erreur chargement dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Container sx={{ py: 8, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Container>
    );
  }

  // Données simulées pour les graphiques
  const chartData = [
    { name: 'Lun', sessions: 12, poids: 4500, efficiency: 95 },
    { name: 'Mar', sessions: 19, poids: 6200, efficiency: 92 },
    { name: 'Mer', sessions: 15, poids: 5800, efficiency: 88 },
    { name: 'Jeu', sessions: 22, poids: 7100, efficiency: 94 },
    { name: 'Ven', sessions: 18, poids: 6800, efficiency: 91 },
    { name: 'Sam', sessions: 10, poids: 4100, efficiency: 96 },
    { name: 'Dim', sessions: 8, poids: 3200, efficiency: 89 }
  ];

  const anomalyData = [
    { x: 1, y: 45, size: 100 },
    { x: 3, y: 62, size: 150 },
    { x: 5, y: 38, size: 120 },
    { x: 7, y: 55, size: 110 }
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      {/* En-tête */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h3" sx={{ fontWeight: 'bold', mb: 1 }}>
          🚚 Tableau de Bord Professionnel
        </Typography>
        <Typography variant="body1" color="textSecondary">
          Suivi temps réel de votre flotte - Dernière mise à jour: {new Date().toLocaleTimeString()}
        </Typography>
      </Box>

      {/* KPIs */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                  <Typography variant="body2" sx={{ opacity: 0.9 }}>Efficacité Globale</Typography>
                  <Typography variant="h4" sx={{ fontWeight: 'bold', my: 1 }}>
                    {data?.efficiency || 92}%
                  </Typography>
                  <Chip label="↑ +2.5%" size="small" sx={{ background: 'rgba(255,255,255,0.3)' }} />
                </Box>
                <TrendingUpIcon sx={{ fontSize: 40, opacity: 0.7 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)', color: 'white' }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                  <Typography variant="body2" sx={{ opacity: 0.9 }}>Perte Moyenne</Typography>
                  <Typography variant="h4" sx={{ fontWeight: 'bold', my: 1 }}>
                    {data?.avgWeightLoss || 12}kg
                  </Typography>
                  <Chip label="↓ -8%" size="small" sx={{ background: 'rgba(255,255,255,0.3)' }} />
                </Box>
                <WarningIcon sx={{ fontSize: 40, opacity: 0.7 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)', color: 'white' }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                  <Typography variant="body2" sx={{ opacity: 0.9 }}>Sessions</Typography>
                  <Typography variant="h4" sx={{ fontWeight: 'bold', my: 1 }}>
                    {data?.totalSessions || 104}
                  </Typography>
                  <Chip label="Cette semaine" size="small" sx={{ background: 'rgba(255,255,255,0.3)' }} />
                </Box>
                <LocalShippingIcon sx={{ fontSize: 40, opacity: 0.7 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ background: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)', color: 'white' }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                  <Typography variant="body2" sx={{ opacity: 0.9 }}>Poids Total</Typography>
                  <Typography variant="h4" sx={{ fontWeight: 'bold', my: 1 }}>
                    {Math.round((data?.totalWeight || 0) / 1000)}T
                  </Typography>
                  <Chip label="Transporté" size="small" sx={{ background: 'rgba(255,255,255,0.3)' }} />
                </Box>
                <CheckCircleIcon sx={{ fontSize: 40, opacity: 0.7 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Graphiques Principaux */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3, borderRadius: 2, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
            <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 2 }}>
              📊 Tendance Activité Hebdomadaire
            </Typography>
            <ResponsiveContainer width="100%" height={350}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorSessions" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#667eea" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#667eea" stopOpacity={0.1} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Area type="monotone" dataKey="sessions" stroke="#667eea" fillOpacity={1} fill="url(#colorSessions)" />
              </AreaChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3, borderRadius: 2, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
            <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 2 }}>
              📈 Performance Efficacité
            </Typography>
            <ResponsiveContainer width="100%" height={350}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis yAxisId="left" />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip />
                <Legend />
                <Line yAxisId="left" type="monotone" dataKey="poids" stroke="#f5576c" strokeWidth={2} />
                <Line yAxisId="right" type="monotone" dataKey="efficiency" stroke="#4caf50" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>
      </Grid>

      {/* Anomalies et Alertes */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3, borderRadius: 2, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
            <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 2 }}>
              🚨 Anomalies Détectées
            </Typography>
            {alerts.length === 0 ? (
              <Alert severity="success">Aucune anomalie - Flotte en bon état</Alert>
            ) : (
              <List>
                {alerts.slice(0, 5).map((alert, idx) => (
                  <Box key={idx}>
                    <ListItem>
                      <ListItemIcon>
                        <ErrorIcon sx={{ color: '#f44336' }} />
                      </ListItemIcon>
                      <ListItemText
                        primary={alert.type === 'WARNING_LOAD' ? 'Anomalie Chargement' : 'Anomalie Transit'}
                        secondary={`Écart: ${alert.weightGap}kg | Perte: ${alert.potentialLoss}€`}
                      />
                    </ListItem>
                    {idx < alerts.length - 1 && <Divider />}
                  </Box>
                ))}
              </List>
            )}
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3, borderRadius: 2, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
            <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 2 }}>
              ⚠️ Distribution Alertes
            </Typography>
            <ResponsiveContainer width="100%" height={300}>
              <ScatterChart data={anomalyData} margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="x" type="number" />
                <YAxis dataKey="y" type="number" />
                <Tooltip />
                <Scatter name="Anomalies" data={anomalyData} fill="#f44336" />
              </ScatterChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>
      </Grid>

      {/* Recommandations */}
      <Paper sx={{ p: 3, borderRadius: 2, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
        <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 2 }}>
          💡 Recommandations Intelligentes
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={4}>
            <Alert severity="warning">
              <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }}>
                Réduire les pertes
              </Typography>
              <Typography variant="body2">
                Améliorer le process de chargement pour récupérer 2-3% de rendement
              </Typography>
            </Alert>
          </Grid>
          <Grid item xs={12} sm={6} md={4}>
            <Alert severity="info">
              <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }}>
                Maintenance préventive
              </Typography>
              <Typography variant="body2">
                3 véhicules nécessitent une révision dans les 2 semaines
              </Typography>
            </Alert>
          </Grid>
          <Grid item xs={12} sm={6} md={4}>
            <Alert severity="success">
              <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }}>
                Optimisation carburant
              </Typography>
              <Typography variant="body2">
                Formation éco-conduite peut économiser 5-8% de carburant
              </Typography>
            </Alert>
          </Grid>
        </Grid>
      </Paper>
    </Container>
  );
}
