import React from 'react';
import {
  Container,
  Grid,
  Paper,
  Typography,
  Card,
  CardContent,
  CardHeader,
  Box,
  LinearProgress,
  Chip,
  Alert
} from '@mui/material';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import WarningIcon from '@mui/icons-material/Warning';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

export default function AnalyticsDashboard() {
  const [performanceData, setPerformanceData] = React.useState(null);
  const [anomalies, setAnomalies] = React.useState([]);
  const [profitOptimization, setProfitOptimization] = React.useState(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetchAnalyticsData();
    // Rafraîchir toutes les 5 minutes
    const interval = setInterval(fetchAnalyticsData, 300000);
    return () => clearInterval(interval);
  }, []);

  const fetchAnalyticsData = async () => {
    try {
      setLoading(true);
      const [perfRes, anomRes, profitRes] = await Promise.all([
        axios.get(`${API_URL}/analysis/performance-overview`),
        axios.get(`${API_URL}/analysis/anomalies`),
        axios.get(`${API_URL}/analysis/profit-optimization`)
      ]);

      setPerformanceData(perfRes.data);
      setAnomalies(anomRes.data.anomalies || []);
      setProfitOptimization(profitRes.data);
    } catch (error) {
      console.error('Erreur chargement données analytiques:', error);
    } finally {
      setLoading(false);
    }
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
      <Typography variant="h4" gutterBottom sx={{ mb: 4, fontWeight: 'bold' }}>
        📊 Tableau de Bord Analytique
      </Typography>

      {/* KPIs Principaux */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
            <CardContent sx={{ color: 'white' }}>
              <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                <Box>
                  <Typography color="rgba(255,255,255,0.8)" gutterBottom>
                    Efficacité
                  </Typography>
                  <Typography variant="h4">
                    {performanceData?.efficiency || 0}%
                  </Typography>
                </Box>
                <CheckCircleIcon sx={{ fontSize: 40 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' }}>
            <CardContent sx={{ color: 'white' }}>
              <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                <Box>
                  <Typography color="rgba(255,255,255,0.8)" gutterBottom>
                    Perte Moyenne
                  </Typography>
                  <Typography variant="h4">
                    {performanceData?.avgWeightLoss || 0} kg
                  </Typography>
                </Box>
                <WarningIcon sx={{ fontSize: 40 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)' }}>
            <CardContent sx={{ color: 'white' }}>
              <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                <Box>
                  <Typography color="rgba(255,255,255,0.8)" gutterBottom>
                    Gains Estimés
                  </Typography>
                  <Typography variant="h4">
                    {profitOptimization?.totalPotentialGain || 0}€
                  </Typography>
                </Box>
                <TrendingUpIcon sx={{ fontSize: 40 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ background: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)' }}>
            <CardContent sx={{ color: 'white' }}>
              <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                <Box>
                  <Typography color="rgba(255,255,255,0.8)" gutterBottom>
                    Total Poids
                  </Typography>
                  <Typography variant="h4">
                    {Math.round(performanceData?.totalWeight / 1000)}T
                  </Typography>
                </Box>
                <CheckCircleIcon sx={{ fontSize: 40 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Graphiques */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>Tendance Efficacité</Typography>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={[
                { name: 'Jour 1', efficacité: 85 },
                { name: 'Jour 2', efficacité: 88 },
                { name: 'Jour 3', efficacité: 82 },
                { name: 'Jour 4', efficacité: performanceData?.efficiency || 85 }
              ]}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="efficacité" stroke="#667eea" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>Distribution Anomalies</Typography>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={[
                    { name: 'OK', value: performanceData?.totalSessions - performanceData?.alertCount || 0 },
                    { name: 'Alertes', value: performanceData?.alertCount || 0 }
                  ]}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name}: ${value}`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  <Cell fill="#4caf50" />
                  <Cell fill="#f44336" />
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>
      </Grid>

      {/* Anomalies Récentes */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          🚨 Anomalies Détectées ({anomalies.length})
        </Typography>
        {anomalies.length === 0 ? (
          <Alert severity="success">Aucune anomalie détectée</Alert>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {anomalies.slice(0, 5).map((anomaly, idx) => (
              <Card key={idx} sx={{ background: anomaly.severity === 'HIGH' ? '#ffe0e0' : '#fff3e0' }}>
                <CardContent>
                  <Box display="flex" justifyContent="space-between" alignItems="center">
                    <Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }}>
                        {anomaly.type === 'WARNING_LOAD' ? 'Anomalie Chargement' : 'Anomalie Transit'}
                      </Typography>
                      <Typography variant="body2">
                        Écart: {anomaly.weightGap} kg | Perte estimée: {anomaly.potentialLoss}€
                      </Typography>
                    </Box>
                    <Chip
                      label={anomaly.severity}
                      color={anomaly.severity === 'HIGH' ? 'error' : 'warning'}
                      variant="outlined"
                    />
                  </Box>
                </CardContent>
              </Card>
            ))}
          </Box>
        )}
      </Paper>

      {/* Recommandations */}
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" gutterBottom>
          💡 Recommandations d'Optimisation
        </Typography>
        {profitOptimization?.recommendations?.map((rec, idx) => (
          <Alert
            key={idx}
            severity={rec.priority === 'HIGH' ? 'error' : rec.priority === 'MEDIUM' ? 'warning' : 'info'}
            sx={{ mb: 2 }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }}>
              {rec.title}
            </Typography>
            <Typography variant="body2">
              {rec.action} | Impact: {rec.impact}
            </Typography>
          </Alert>
        ))}
      </Paper>
    </Container>
  );
}
