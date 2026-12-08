import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  CircularProgress,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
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
import { LocalGasStationOutlined, RefreshOutlined, UploadFileOutlined } from '@mui/icons-material';
import { fuelService } from '../../services/api';
import './Fuel.css';

const localDateTimeValue = (value = new Date()) => {
  const date = new Date(value);
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
};

const formatMad = (value) => value == null
  ? '—'
  : new Intl.NumberFormat('fr-MA', {
    style: 'currency',
    currency: 'MAD',
    maximumFractionDigits: 2
  }).format(value);

const formatDate = (value) => value ? new Date(value).toLocaleString('fr-MA') : '—';

const emptyForm = () => ({
  vehicleId: '',
  occurredAt: localDateTimeValue(),
  city: '',
  station: '',
  liters: '',
  pricePerLiter: '',
  totalAmount: '',
  odometerKm: '',
  fullTank: false,
  source: 'manual'
});

const Fuel = () => {
  const [dashboard, setDashboard] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [selectedFile, setSelectedFile] = useState(null);
  const [ocrText, setOcrText] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const response = await fuelService.getDashboard();
      const data = response.data;
      setDashboard(data);
      setForm((current) => ({
        ...current,
        vehicleId: current.vehicleId || data.vehicles[0]?._id || ''
      }));
      setError('');
    } catch (requestError) {
      console.error('Erreur de chargement du suivi carburant:', requestError);
      setError(requestError.response?.data?.error || 'Impossible de charger le suivi carburant.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const cityPrice = useMemo(() => {
    if (!dashboard || !form.city.trim()) return null;
    const normalize = (value) => value.normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
    return dashboard.cityPrices.find((item) => normalize(item.city) === normalize(form.city));
  }, [dashboard, form.city]);

  const updateForm = (field) => (event) => {
    const value = field === 'fullTank' ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    setError('');
    setSuccess('');
  };

  const handleReceipt = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setBusy(true);
    setError('');
    setSuccess('');
    setOcrText('');
    const formData = new FormData();
    formData.append('receipt', file);

    try {
      const response = await fuelService.recognizeReceipt(formData);
      const { fields, text } = response.data;
      setOcrText(text);
      setForm((current) => ({
        ...current,
        liters: fields.liters ?? current.liters,
        pricePerLiter: fields.pricePerLiter ?? current.pricePerLiter,
        totalAmount: fields.totalAmount ?? current.totalAmount,
        occurredAt: fields.occurredAt ? localDateTimeValue(fields.occurredAt) : current.occurredAt,
        source: 'ocr'
      }));
      setSuccess('OCR terminé localement. Vérifie et corrige les valeurs détectées avant de les enregistrer.');
    } catch (requestError) {
      console.error('Erreur OCR du ticket:', requestError);
      setError(requestError.response?.data?.error || 'La lecture OCR du ticket a échoué.');
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');

    try {
      const response = await fuelService.createRecord({
        ...form,
        occurredAt: new Date(form.occurredAt).toISOString(),
        liters: Number(form.liters),
        pricePerLiter: form.pricePerLiter === '' ? null : Number(form.pricePerLiter),
        totalAmount: form.totalAmount === '' ? null : Number(form.totalAmount),
        odometerKm: Number(form.odometerKm)
      });
      const { record, analysis, alertsCreated } = response.data;
      if (alertsCreated > 0) {
        setSuccess(`Ticket enregistré. Anomalie de consommation détectée pour ${record.vehicleId.registration_number}.`);
      } else if (analysis) {
        setSuccess(
          `Ticket enregistré. Consommation calculée : ${analysis.consumptionLPer100Km} L/100 km` +
          (analysis.baselineLPer100Km == null
            ? ' — référence en cours de constitution.'
            : ` — référence ${analysis.baselineLPer100Km} L/100 km.`)
        );
      } else {
        setSuccess('Ticket enregistré. Un calcul sera possible après deux pleins confirmés avec leur kilométrage.');
      }
      setForm((current) => ({
        ...emptyForm(),
        vehicleId: current.vehicleId
      }));
      setSelectedFile(null);
      setOcrText('');
      await loadDashboard();
    } catch (requestError) {
      console.error('Erreur d’enregistrement du ticket:', requestError);
      setError(requestError.response?.data?.error || 'Impossible d’enregistrer ce ticket.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshPrices = async () => {
    setBusy(true);
    setError('');
    try {
      await fuelService.refreshPrices();
      setSuccess('Prix national de référence actualisé depuis la source externe.');
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'La source externe du prix est indisponible.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <Box className="fuel-loading"><CircularProgress /></Box>;
  }

  const national = dashboard?.source?.nationalPrice;

  return (
    <Box className="page-container">
      <Box className="page-heading fuel-heading">
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Carburant et anomalies</Typography>
          <Typography color="text.secondary">
            Tickets OCR locaux, coûts en MAD et consommation calculée entre pleins confirmés.
          </Typography>
        </Box>
        <Button
          variant="outlined"
          startIcon={<RefreshOutlined />}
          onClick={handleRefreshPrices}
          disabled={busy}
        >
          Actualiser le prix national
        </Button>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}
      {dashboard?.source?.refreshError && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {dashboard.source.refreshError}
          {national && ` Dernier prix conservé : ${formatMad(national.pricePerLiter)} (${formatDate(national.asOfDate)}).`}
        </Alert>
      )}

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} lg={3}>
          <Card className="content-card fuel-metric"><CardContent>
            <Typography color="text.secondary">Dépenses enregistrées · 30 jours</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>{formatMad(dashboard?.summary.totalSpend30Days)}</Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <Card className="content-card fuel-metric"><CardContent>
            <Typography color="text.secondary">Litres enregistrés · 30 jours</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>{dashboard?.summary.totalLiters30Days ?? 0} L</Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <Card className="content-card fuel-metric"><CardContent>
            <Typography color="text.secondary">Consommation moyenne calculée</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>
              {dashboard?.summary.averageConsumptionLPer100Km == null
                ? 'En attente de pleins'
                : `${dashboard.summary.averageConsumptionLPer100Km} L/100 km`}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {dashboard?.summary.calculatedIntervals || 0} intervalle(s) pleins-à-pleins
            </Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <Card className="content-card fuel-metric"><CardContent>
            <Typography color="text.secondary">Prix national diesel (référence)</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>
              {national ? `${formatMad(national.pricePerLiter)}/L` : 'Indisponible'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {national ? `Mise à jour source : ${formatDate(national.asOfDate)}` : 'Aucun prix externe en cache'}
            </Typography>
          </CardContent></Card>
        </Grid>
      </Grid>

      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={5}>
          <Card className="content-card">
            <CardContent>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>Ajouter un ticket de gasoil</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Le fichier est traité localement et n’est pas conservé. Vérifie les champs OCR avant l’enregistrement.
              </Typography>
              <Button
                component="label"
                variant="outlined"
                startIcon={busy ? <CircularProgress size={18} /> : <UploadFileOutlined />}
                disabled={busy}
                sx={{ mb: 1.5 }}
              >
                {busy ? 'Lecture en cours…' : 'Choisir un ticket ou une facture'}
                <input hidden type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={handleReceipt} />
              </Button>
              {selectedFile && <Typography variant="caption" display="block" sx={{ mb: 2 }}>{selectedFile.name}</Typography>}
              <Typography variant="caption" display="block" color="text.secondary" sx={{ mb: 2 }}>
                OCR français/anglais : JPEG, PNG, WebP ou PDF, 8 Mo maximum. Pour un PDF scanné, seule la première page est lue.
              </Typography>

              {ocrText && (
                <details className="fuel-ocr-text">
                  <summary>Afficher le texte lu par OCR</summary>
                  <pre>{ocrText}</pre>
                </details>
              )}

              <Box component="form" onSubmit={handleSubmit} className="fuel-form">
                <FormControl fullWidth required>
                  <InputLabel id="fuel-vehicle-label">Voiture</InputLabel>
                  <Select
                    labelId="fuel-vehicle-label"
                    value={form.vehicleId}
                    label="Voiture"
                    onChange={updateForm('vehicleId')}
                  >
                    {(dashboard?.vehicles || []).map((vehicle) => (
                      <MenuItem value={vehicle._id} key={vehicle._id}>
                        {vehicle.registration_number}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <Grid container spacing={1.5}>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth required label="Ville de la station" value={form.city} onChange={updateForm('city')} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth label="Station" value={form.station} onChange={updateForm('station')} />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField
                      fullWidth required type="datetime-local" label="Date du ticket"
                      InputLabelProps={{ shrink: true }}
                      value={form.occurredAt} onChange={updateForm('occurredAt')}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth required type="number" label="Litres" inputProps={{ min: 0.01, step: 0.01 }} value={form.liters} onChange={updateForm('liters')} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth type="number" label="Prix par litre (MAD)" inputProps={{ min: 0.01, step: 0.01 }} value={form.pricePerLiter} onChange={updateForm('pricePerLiter')} helperText={cityPrice?.isCurrent ? `Dernier ticket dans ${cityPrice.city} : ${formatMad(cityPrice.pricePerLiter)}/L` : ''} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth type="number" label="Montant payé (MAD)" inputProps={{ min: 0.01, step: 0.01 }} value={form.totalAmount} onChange={updateForm('totalAmount')} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth required type="number" label="Kilométrage au ticket" inputProps={{ min: 0, step: 1 }} value={form.odometerKm} onChange={updateForm('odometerKm')} />
                  </Grid>
                </Grid>
                <FormControlLabel
                  control={<Checkbox checked={form.fullTank} onChange={updateForm('fullTank')} />}
                  label="Plein complet (nécessaire pour calculer le L/100 km)"
                />
                <Button
                  type="submit"
                  variant="contained"
                  startIcon={<LocalGasStationOutlined />}
                  disabled={busy || (dashboard?.vehicles || []).length === 0}
                >
                  Enregistrer et analyser
                </Button>
              </Box>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 2 }}>
                Alerte automatique à partir de 3 intervalles de référence, si la consommation dépasse la médiane du véhicule de 15 %.
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={7}>
          <Card className="content-card">
            <CardContent>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Analyse par voiture</Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead><TableRow>
                    <TableCell>Voiture</TableCell><TableCell>Dernière ville renseignée</TableCell>
                    <TableCell>Consommation</TableCell><TableCell>Coût estimé /100 km</TableCell>
                    <TableCell>Prix retenu</TableCell>
                  </TableRow></TableHead>
                  <TableBody>
                    {(dashboard?.vehicles || []).map((vehicle) => (
                      <TableRow key={vehicle._id}>
                        <TableCell>{vehicle.registration_number}</TableCell>
                        <TableCell>{vehicle.lastRefuelCity || '—'}</TableCell>
                        <TableCell>{vehicle.consumptionLPer100Km == null ? '—' : `${vehicle.consumptionLPer100Km} L`}</TableCell>
                        <TableCell>{formatMad(vehicle.averageCostPer100Km)}</TableCell>
                        <TableCell>
                          {vehicle.appliedPrice
                            ? `${formatMad(vehicle.appliedPrice.pricePerLiter)}/L · ${vehicle.appliedPrice.isCitySpecific ? 'ticket ville' : 'moyenne nationale'}`
                            : '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                    {(dashboard?.vehicles || []).length === 0 && (
                      <TableRow><TableCell colSpan={5}>Aucune voiture de service enregistrée.</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1.5 }}>
                Le prix ville vient du dernier ticket confirmé dans cette ville; sinon le coût utilise la moyenne nationale, clairement indiquée.
                La position GPS n’est pas envoyée à un service externe pour déterminer la ville.
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12}>
          <Card className="content-card">
            <CardContent>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Derniers ravitaillements</Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead><TableRow>
                    <TableCell>Date</TableCell><TableCell>Voiture</TableCell><TableCell>Ville</TableCell>
                    <TableCell>Litres</TableCell><TableCell>Prix/L</TableCell><TableCell>Total</TableCell>
                    <TableCell>L/100 km</TableCell><TableCell>Analyse</TableCell>
                  </TableRow></TableHead>
                  <TableBody>
                    {(dashboard?.records || []).map((record) => (
                      <TableRow key={record._id}>
                        <TableCell>{formatDate(record.occurredAt)}</TableCell>
                        <TableCell>{record.vehicleId?.registration_number || '—'}</TableCell>
                        <TableCell>{record.city}</TableCell>
                        <TableCell>{record.liters}</TableCell>
                        <TableCell>{formatMad(record.pricePerLiter)}</TableCell>
                        <TableCell>{formatMad(record.totalAmount)}</TableCell>
                        <TableCell>{record.consumptionLPer100Km == null ? '—' : record.consumptionLPer100Km}</TableCell>
                        <TableCell>{record.isAnomaly ? 'Anomalie' : record.consumptionLPer100Km == null ? 'Référence en cours' : 'Normal'}</TableCell>
                      </TableRow>
                    ))}
                    {(dashboard?.records || []).length === 0 && (
                      <TableRow><TableCell colSpan={8}>Aucun ticket enregistré. Ajoute une photo pour démarrer la référence.</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12}>
          <Card className="content-card">
            <CardContent>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>Prix par ville observés sur les tickets</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Ces prix correspondent aux derniers tickets confirmés. La source publique externe ne fournit qu’une moyenne nationale hebdomadaire, utilisée en fallback.
              </Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead><TableRow><TableCell>Ville</TableCell><TableCell>Prix gasoil/L</TableCell><TableCell>Station</TableCell><TableCell>Date d’observation</TableCell><TableCell>Fraîcheur</TableCell></TableRow></TableHead>
                  <TableBody>
                    {(dashboard?.cityPrices || []).map((price) => (
                      <TableRow key={`${price.city}-${price.asOfDate}`}>
                        <TableCell>{price.city}</TableCell>
                        <TableCell>{formatMad(price.pricePerLiter)}</TableCell>
                        <TableCell>{price.station || '—'}</TableCell>
                        <TableCell>{formatDate(price.asOfDate)}</TableCell>
                        <TableCell>{price.isCurrent ? 'À jour (< 30 jours)' : 'Ancien prix'}</TableCell>
                      </TableRow>
                    ))}
                    {(dashboard?.cityPrices || []).length === 0 && (
                      <TableRow><TableCell colSpan={5}>Aucun ticket n’a encore établi de prix propre à une ville.</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default Fuel;
