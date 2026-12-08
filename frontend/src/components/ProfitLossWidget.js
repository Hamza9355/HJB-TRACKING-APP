import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  LinearProgress,
  Chip,
  Grid,
  Alert,
  CircularProgress
} from '@mui/material';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import MoneyIcon from '@mui/icons-material/Money';
import AlertIcon from '@mui/icons-material/Alert';
import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

export default function ProfitLossWidget() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProfitData();
    const interval = setInterval(fetchProfitData, 120000); // Toutes les 2 minutes
    return () => clearInterval(interval);
  }, []);

  const fetchProfitData = async () => {
    try {
      const [analysisRes, optimRes] = await Promise.all([
        axios.get(`${API_URL}/analysis/performance-overview`),
        axios.get(`${API_URL}/analysis/profit-optimization`)
      ]);

      const analysis = analysisRes.data;
      const optim = optimRes.data;

      // Calcul pertes et gains
      const estimatedLosses = Math.round(analysis.avgWeightLoss * analysis.totalSessions * 0.02); // 2€/kg
      const potentialGains = optim.totalPotentialGain;
      const netGain = potentialGains - estimatedLosses;

      setData({
        totalSessions: analysis.totalSessions,
        avgWeightLoss: analysis.avgWeightLoss,
        efficiency: analysis.efficiency,
        estimatedLosses,
        potentialGains,
        netGain,
        recommendations: optim.recommendations
      });
    } catch (error) {
      console.error('Erreur chargement données profit:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Card sx={{ p: 3, textAlign: 'center' }}>
        <CircularProgress />
      </Card>
    );
  }

  if (!data) {
    return (
      <Card>
        <CardContent>
          <Alert severity="error">Impossible de charger les données</Alert>
        </CardContent>
      </Card>
    );
  }

  const gaiPercentage = data.efficiency;
  const netGainPositive = data.netGain >= 0;

  return (
    <Box>
      <Grid container spacing={2}>
        {/* Gains Potentiels */}
        <Grid item xs={12} md={6}>
          <Card sx={{ background: 'linear-gradient(135deg, #4caf50 0%, #45a049 100%)', color: 'white' }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                  <Typography variant="body2" sx={{ opacity: 0.9 }}>
                    Gains Potentiels
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 'bold', my: 1 }}>
                    +{data.potentialGains}€
                  </Typography>
                  <Typography variant="caption" sx={{ opacity: 0.8 }}>
                    Sur 30 jours
                  </Typography>
                </Box>
                <TrendingUpIcon sx={{ fontSize: 50, opacity: 0.6 }} />
              </Box>
              <LinearProgress
                variant="determinate"
                value={Math.min(gaiPercentage, 100)}
                sx={{
                  mt: 2,
                  backgroundColor: 'rgba(255,255,255,0.3)',
                  '& .MuiLinearProgress-bar': {
                    backgroundColor: '#ffffff'
                  }
                }}
              />
              <Typography variant="caption" sx={{ display: 'block', mt: 1, opacity: 0.8 }}>
                Efficacité: {data.efficiency}%
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        {/* Pertes Estimées */}
        <Grid item xs={12} md={6}>
          <Card sx={{ background: 'linear-gradient(135deg, #f44336 0%, #e53935 100%)', color: 'white' }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                  <Typography variant="body2" sx={{ opacity: 0.9 }}>
                    Pertes Estimées
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 'bold', my: 1 }}>
                    -{data.estimatedLosses}€
                  </Typography>
                  <Typography variant="caption" sx={{ opacity: 0.8 }}>
                    {data.avgWeightLoss}kg moyenne/session
                  </Typography>
                </Box>
                <TrendingDownIcon sx={{ fontSize: 50, opacity: 0.6 }} />
              </Box>
              <LinearProgress
                variant="determinate"
                value={Math.min((data.estimatedLosses / data.potentialGains) * 100, 100)}
                sx={{
                  mt: 2,
                  backgroundColor: 'rgba(255,255,255,0.3)',
                  '& .MuiLinearProgress-bar': {
                    backgroundColor: '#ffffff'
                  }
                }}
              />
              <Typography variant="caption" sx={{ display: 'block', mt: 1, opacity: 0.8 }}>
                {data.totalSessions} sessions analysées
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        {/* Bilan Net */}
        <Grid item xs={12}>
          <Card
            sx={{
              background: netGainPositive
                ? 'linear-gradient(135deg, #4caf50 0%, #45a049 100%)'
                : 'linear-gradient(135deg, #ff9800 0%, #f57c00 100%)',
              color: 'white'
            }}
          >
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                  <Typography variant="body2" sx={{ opacity: 0.9 }}>
                    Bilan Net
                  </Typography>
                  <Typography variant="h3" sx={{ fontWeight: 'bold', my: 1 }}>
                    {netGainPositive ? '+' : '-'}{Math.abs(data.netGain)}€
                  </Typography>
                </Box>
                <MoneyIcon sx={{ fontSize: 60, opacity: 0.6 }} />
              </Box>
              <Box sx={{ mt: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Chip
                  label="Optimisable"
                  icon={<AlertIcon />}
                  sx={{ background: 'rgba(255,255,255,0.3)', color: 'white' }}
                />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Recommandations */}
        <Grid item xs={12}>
          <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 1 }}>
            💡 Recommandations pour Augmenter les Gains
          </Typography>
          {data.recommendations.map((rec, idx) => (
            <Alert
              key={idx}
              severity={rec.priority === 'HIGH' ? 'error' : rec.priority === 'MEDIUM' ? 'warning' : 'info'}
              sx={{ mb: 1 }}
            >
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }}>
                  {rec.title}
                </Typography>
                <Typography variant="body2">
                  {rec.action} | Impact: {rec.impact}
                </Typography>
              </Box>
            </Alert>
          ))}
        </Grid>
      </Grid>
    </Box>
  );
}
