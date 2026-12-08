import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Grid, TextField, Typography } from '@mui/material';
import { DownloadOutlined, PrintOutlined } from '@mui/icons-material';
import {
  alertService,
  maintenanceService,
  reportService,
  vehicleService
} from '../../services/api';
import AlertCard from '../../components/Common/AlertCard';
import LoadingSpinner from '../../components/Common/LoadingSpinner';

const escapeCsv = (value) => {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

const downloadCsv = (filename, headers, rows) => {
  const contents = [headers, ...rows]
    .map((row) => row.map(escapeCsv).join(';'))
    .join('\r\n');
  const blob = new Blob([`\uFEFF${contents}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const getDateInputValue = (date) => {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
};

const getInitialPeriod = () => {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 29);
  return { from: getDateInputValue(from), to: getDateInputValue(to) };
};

const formatDateTime = (value) => value ? new Date(value).toLocaleString('fr-MA') : '';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}[character]));

const reportSummaryRows = (report) => [
  ['Période', `${report.period.from} – ${report.period.to}`],
  ['Distance parcourue estimée (km)', report.summary.distanceKm ?? 'Indisponible'],
  ['Vitesse moyenne des mesures (km/h)', report.summary.averageSpeedKmh ?? 'Indisponible'],
  ['Vitesse maximale enregistrée (km/h)', report.summary.maximumSpeedKmh ?? 'Indisponible'],
  ['Relevés télémétriques', report.summary.telemetryCount],
  ['Alertes', report.summary.alertCount],
  ['Carburant saisi (L)', report.summary.fuelLiters],
  ['Coût carburant saisi (MAD)', report.summary.fuelCostMad],
  ['Anomalies de consommation', report.summary.fuelAnomalyCount],
  ['Interventions de maintenance', report.summary.maintenanceCount],
  ['Coût maintenance (MAD)', report.summary.maintenanceCostMad]
];

const buildPrintableReport = (report) => {
  const vehicleName = [
    report.vehicle.registration_number,
    report.vehicle.manufacturer,
    report.vehicle.model
  ].filter(Boolean).join(' ');
  const table = (headers, rows) => `
    <table><thead><tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join('')}</tr></thead>
    <tbody>${rows.length
      ? rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')
      : `<tr><td colspan="${headers.length}">Aucune donnée pour cette période</td></tr>`}
    </tbody></table>`;
  const summaryHtml = table(['Indicateur', 'Valeur'], reportSummaryRows(report));
  const alertHtml = table(
    ['Date', 'Alerte', 'Sévérité', 'Détail'],
    report.alerts.map((alert) => [
      formatDateTime(alert.date_création),
      alert.titre,
      alert.sévérité,
      alert.description
    ])
  );
  const fuelHtml = table(
    ['Date', 'Ville', 'Litres', 'Prix/L (MAD)', 'Total (MAD)', 'Consommation L/100 km'],
    report.fillups.map((fillup) => [
      formatDateTime(fillup.occurredAt),
      fillup.city,
      fillup.liters,
      fillup.pricePerLiter,
      fillup.totalAmount,
      fillup.consumptionLPer100Km ?? '—'
    ])
  );
  const maintenanceHtml = table(
    ['Date', 'Type', 'Intervention', 'Coût (MAD)', 'Statut'],
    report.maintenances.map((maintenance) => [
      formatDateTime(maintenance.date),
      maintenance.type,
      maintenance.description,
      maintenance.coût,
      maintenance.statut
    ])
  );
  const telemetryRows = report.telemetry.slice(-100).reverse().map((entry) => [
    formatDateTime(entry.capturedAt),
    entry.speedKmh == null ? '—' : `${entry.speedKmh} km/h`,
    entry.odometerKm ?? '—',
    entry.status ?? '—',
    entry.latitude == null || entry.longitude == null
      ? '—'
      : `${entry.latitude}, ${entry.longitude}`
  ]);
  const telemetryNote = report.summary.telemetryTruncated
    ? '<p>La télémétrie du CSV est limitée aux 10 000 dernières observations; cet aperçu PDF affiche les 100 plus récentes.</p>'
    : '<p>Cet aperçu PDF affiche au maximum les 100 observations les plus récentes. Le CSV contient les observations disponibles de la période.</p>';

  return `<!doctype html>
    <html lang="fr"><head><meta charset="utf-8"><title>Rapport ${escapeHtml(vehicleName)}</title>
    <style>
      body{font:14px Arial,sans-serif;color:#243447;margin:28px}
      h1{color:#174c72;font-size:24px}h2{margin-top:24px;color:#174c72;font-size:17px}
      p{color:#526578}table{width:100%;border-collapse:collapse;margin:10px 0 18px}
      th,td{border:1px solid #d5dee7;padding:7px;text-align:left;vertical-align:top}
      th{background:#edf4f9}tr{page-break-inside:avoid}
      @media print{body{margin:12mm}h2{page-break-after:avoid}}
    </style></head><body>
    <h1>Rapport véhicule — ${escapeHtml(vehicleName)}</h1>
    <p>Période : ${escapeHtml(report.period.from)} au ${escapeHtml(report.period.to)} · Généré le ${escapeHtml(new Date().toLocaleString('fr-MA'))}</p>
    <h2>Synthèse</h2>${summaryHtml}
    <h2>Alertes et anomalies</h2>${alertHtml}
    <h2>Ravitaillements enregistrés</h2>${fuelHtml}
    <h2>Maintenance</h2>${maintenanceHtml}
    <h2>Relevés icCar récents</h2>${telemetryNote}
    ${table(['Date', 'Vitesse', 'Odomètre (km)', 'État', 'Position GPS'], telemetryRows)}
    </body></html>`;
};

const Reports = () => {
  const [vehicles, setVehicles] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [maintenances, setMaintenances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [period, setPeriod] = useState(getInitialPeriod);
  const [reportError, setReportError] = useState('');
  const [busyReport, setBusyReport] = useState('');

  useEffect(() => {
    Promise.all([
      vehicleService.getAll(),
      alertService.getAll(),
      maintenanceService.getAll(),
    ]).then(([vehicleResponse, alertResponse, maintenanceResponse]) => {
      setVehicles(Array.isArray(vehicleResponse.data) ? vehicleResponse.data : []);
      setAlerts(Array.isArray(alertResponse.data) ? alertResponse.data : []);
      setMaintenances(Array.isArray(maintenanceResponse.data) ? maintenanceResponse.data : []);
    }).catch((requestError) => {
      console.error('Erreur lors du chargement des données de rapport:', requestError);
      setError('Impossible de charger les données des rapports.');
    }).finally(() => setLoading(false));
  }, []);

  const getVehicleReport = async (vehicle) => {
    if (!period.from || !period.to || period.from > period.to) {
      setReportError('Sélectionne une période valide.');
      return null;
    }

    setReportError('');
    setBusyReport(vehicle._id);
    try {
      const response = await reportService.getVehicleReport(vehicle._id, period);
      return response.data;
    } catch (requestError) {
      console.error('Erreur lors de la génération du rapport véhicule:', requestError);
      setReportError(requestError.response?.data?.error || 'Impossible de générer le rapport de cette voiture.');
      return null;
    } finally {
      setBusyReport('');
    }
  };

  const downloadVehicleReport = async (vehicle) => {
    const report = await getVehicleReport(vehicle);
    if (!report) return;
    const rows = [
      ['Rapport véhicule', 'Immatriculation', report.vehicle.registration_number, '', '', ''],
      ...reportSummaryRows(report).map(([label, value]) => [
        'Synthèse', label, report.vehicle.registration_number, '', value, ''
      ]),
      ...(report.summary.telemetryTruncated
        ? [['Note', 'Export limité aux 10 000 observations les plus récentes', '', '', '', '']]
        : [])
    ];
    const telemetryRows = report.telemetry.map((entry) => [
      'Télémétrie',
      formatDateTime(entry.capturedAt),
      report.vehicle.registration_number,
      `Vitesse: ${entry.speedKmh ?? '—'} km/h; Odomètre: ${entry.odometerKm ?? '—'} km; État: ${entry.status || '—'}`,
      entry.latitude == null || entry.longitude == null ? '' : `${entry.latitude}, ${entry.longitude}`,
      entry.engineOn == null ? '' : entry.engineOn ? 'Moteur allumé' : 'Moteur éteint'
    ]);
    const alertRows = report.alerts.map((alert) => [
      'Alerte',
      formatDateTime(alert.date_création),
      report.vehicle.registration_number,
      `${alert.titre} — ${alert.description || ''}`,
      alert.valeur_alerte ?? '',
      alert.sévérité || ''
    ]);
    const fillupRows = report.fillups.map((fillup) => [
      'Carburant',
      formatDateTime(fillup.occurredAt),
      report.vehicle.registration_number,
      `Ville: ${fillup.city}; Litres: ${fillup.liters}; Consommation: ${fillup.consumptionLPer100Km ?? '—'} L/100 km`,
      fillup.totalAmount,
      fillup.isAnomaly ? 'Anomalie' : ''
    ]);
    const maintenanceRows = report.maintenances.map((maintenance) => [
      'Maintenance',
      formatDateTime(maintenance.date),
      report.vehicle.registration_number,
      `${maintenance.type}: ${maintenance.description || ''}`,
      maintenance.coût ?? '',
      maintenance.statut || ''
    ]);
    const safeRegistration = report.vehicle.registration_number
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '') || 'vehicule';
    downloadCsv(
      `rapport-${safeRegistration}-${period.from}-${period.to}.csv`,
      ['Section', 'Date / indicateur', 'Véhicule', 'Détail', 'Valeur', 'Note'],
      [...rows, ...telemetryRows, ...alertRows, ...fillupRows, ...maintenanceRows]
    );
  };

  const downloadMonthlyFleetReport = async () => {
    const serviceVehicles = vehicles.filter((vehicle) => vehicle.type === 'VOITURE_SERVICE');
    if (serviceVehicles.length === 0) {
      setReportError('Aucune voiture de service disponible pour le rapport mensuel.');
      return;
    }

    const today = new Date();
    const period = {
      from: getDateInputValue(new Date(today.getFullYear(), today.getMonth(), 1)),
      to: getDateInputValue(today)
    };
    setBusyReport('monthly');
    setReportError('');
    try {
      const reports = await Promise.all(serviceVehicles.map(async (vehicle) => {
        const response = await reportService.getVehicleReport(vehicle._id, period);
        return response.data;
      }));
      const rows = reports.flatMap((report) => [
        ...reportSummaryRows(report).map(([label, value]) => [
          'Synthèse',
          report.vehicle.registration_number,
          label,
          '',
          value
        ]),
        ...report.alerts.map((alert) => [
          'Alerte',
          report.vehicle.registration_number,
          formatDateTime(alert.date_création),
          `${alert.titre} — ${alert.description || ''}`,
          alert.sévérité || ''
        ]),
        ...report.fillups.map((fillup) => [
          'Carburant',
          report.vehicle.registration_number,
          formatDateTime(fillup.occurredAt),
          `${fillup.liters} L · ${fillup.city || 'Ville inconnue'}`,
          fillup.totalAmount ?? ''
        ]),
        ...report.maintenances.map((maintenance) => [
          'Maintenance',
          report.vehicle.registration_number,
          formatDateTime(maintenance.date),
          `${maintenance.type}: ${maintenance.description || ''}`,
          maintenance.coût ?? ''
        ])
      ]);
      downloadCsv(
        `rapport-flotte-${period.from}-${period.to}.csv`,
        ['Section', 'Voiture', 'Date / indicateur', 'Détail', 'Valeur'],
        rows
      );
    } catch (requestError) {
      console.error('Erreur lors de la génération du rapport mensuel:', requestError);
      setReportError(requestError.response?.data?.error || 'Impossible de générer le rapport mensuel de la flotte.');
    } finally {
      setBusyReport('');
    }
  };

  const printVehicleReport = async (vehicle) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      setReportError('Autorise les fenêtres contextuelles pour imprimer le rapport PDF.');
      return;
    }
    const report = await getVehicleReport(vehicle);
    if (!report) {
      printWindow.close();
      return;
    }
    printWindow.document.open();
    printWindow.document.write(buildPrintableReport(report));
    printWindow.document.close();
    printWindow.setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 250);
  };

  if (loading) return <LoadingSpinner />;

  const reports = [
    {
      title: 'Parc automobile',
      description: `${vehicles.length} voiture(s), état icCar, kilométrage et niveau de carburant`,
      icon: '🚘',
      download: () => downloadCsv('trackinova-flotte.csv', [
        'Immatriculation', 'Marque', 'Modèle', 'Statut', 'État icCar', 'Vitesse km/h',
        'Distance km', 'Odomètre km', 'Carburant %', 'Carburant L', 'Moteur', 'Dernière connexion',
      ], vehicles.map((vehicle) => [
        vehicle.registration_number,
        vehicle.manufacturer,
        vehicle.model,
        vehicle.status,
        vehicle.iccar?.status,
        vehicle.iccar?.speedKmh,
        vehicle.iccar?.distanceKm,
        vehicle.iccar?.odometerKm,
        vehicle.iccar?.fuelPercent,
        vehicle.iccar?.fuelQuantity,
        vehicle.iccar?.engineOn == null ? '' : vehicle.iccar.engineOn ? 'Allumé' : 'Éteint',
        vehicle.iccar?.lastConnectedAt ? new Date(vehicle.iccar.lastConnectedAt).toLocaleString() : '',
      ])),
    },
    {
      title: 'Alertes et anomalies',
      description: `${alerts.length} alerte(s) enregistrée(s), avec date, sévérité et statut`,
      icon: '🔔',
      download: () => downloadCsv('trackinova-alertes.csv', [
        'Titre', 'Type', 'Sévérité', 'Voiture', 'Description', 'Résolue', 'Date',
      ], alerts.map((alert) => [
        alert.titre,
        alert.type,
        alert.sévérité,
        alert.vehicleId?.registration_number,
        alert.description,
        alert.résolu ? 'Oui' : 'Non',
        alert.date_création ? new Date(alert.date_création).toLocaleString() : '',
      ])),
    },
    {
      title: 'Maintenance',
      description: `${maintenances.length} intervention(s), historique et coûts`,
      icon: '🧰',
      download: () => downloadCsv('trackinova-maintenance.csv', [
        'Voiture', 'Type', 'Description', 'Coût', 'Date', 'Technicien', 'Statut', 'Kilométrage',
      ], maintenances.map((maintenance) => [
        maintenance.vehicleId?.registration_number,
        maintenance.type,
        maintenance.description,
        maintenance.coût,
        maintenance.date ? new Date(maintenance.date).toLocaleDateString() : '',
        maintenance.technicien,
        maintenance.statut,
        maintenance.kilométrage,
      ])),
    },
  ];

  return (
    <Box className="page-container">
      <Box className="page-heading">
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Rapports de flotte</Typography>
          <Typography color="text.secondary">Exporte les données réellement disponibles dans l’application.</Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button
            variant="contained"
            startIcon={<DownloadOutlined />}
            onClick={downloadMonthlyFleetReport}
            disabled={Boolean(busyReport) || vehicles.length === 0}
          >
            {busyReport === 'monthly' ? 'Génération…' : 'Rapport mensuel de la flotte'}
          </Button>
          <Button variant="outlined" startIcon={<PrintOutlined />} onClick={() => window.print()}>
            Imprimer cette page
          </Button>
        </Box>
      </Box>

      {error && <AlertCard type="error" title="Erreur" message={error} />}

      <Grid container spacing={2.5}>
        {reports.map((report) => (
          <Grid item xs={12} md={6} lg={4} key={report.title}>
            <Card className="content-card">
              <CardContent>
                <Typography variant="h3" sx={{ mb: 1 }}>{report.icon}</Typography>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>{report.title}</Typography>
                <Typography color="text.secondary" sx={{ minHeight: 48, mt: 1, mb: 2 }}>
                  {report.description}
                </Typography>
                <Button
                  variant="contained"
                  startIcon={<DownloadOutlined />}
                  onClick={report.download}
                  disabled={report.title === 'Parc automobile' ? vehicles.length === 0 : false}
                >
                  Télécharger CSV
                </Button>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Box sx={{ mt: 4, mb: 2 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Rapport individuel par voiture</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
          Choisis la période, puis télécharge le détail CSV ou ouvre l’impression pour enregistrer le rapport en PDF.
        </Typography>
      </Box>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
        <TextField
          label="Du"
          type="date"
          value={period.from}
          onChange={(event) => setPeriod((current) => ({ ...current, from: event.target.value }))}
          InputLabelProps={{ shrink: true }}
        />
        <TextField
          label="Au"
          type="date"
          value={period.to}
          onChange={(event) => setPeriod((current) => ({ ...current, to: event.target.value }))}
          InputLabelProps={{ shrink: true }}
        />
      </Box>
      {reportError && <Alert severity="error" sx={{ mb: 2 }}>{reportError}</Alert>}
      <Grid container spacing={2.5}>
        {vehicles.length === 0 ? (
          <Grid item xs={12}>
            <Card className="content-card">
              <CardContent className="empty-state">Aucune voiture enregistrée pour générer un rapport.</CardContent>
            </Card>
          </Grid>
        ) : vehicles.map((vehicle) => (
          <Grid item xs={12} md={6} xl={4} key={vehicle._id}>
            <Card className="content-card">
              <CardContent>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  {vehicle.registration_number}
                </Typography>
                <Typography color="text.secondary">
                  {[vehicle.manufacturer, vehicle.model].filter(Boolean).join(' ') || 'Voiture de service'}
                </Typography>
                <Typography variant="body2" sx={{ mt: 1 }}>
                  {vehicle.iccar?.odometerKm == null
                    ? 'Odomètre icCar indisponible'
                    : `Odomètre actuel : ${vehicle.iccar.odometerKm} km`}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  {vehicle.geofence
                    ? `Zone surveillée : ${vehicle.geofence.name} (alerte à +10 km)`
                    : 'Aucune zone surveillée configurée'}
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Button
                    variant="contained"
                    startIcon={<DownloadOutlined />}
                    onClick={() => downloadVehicleReport(vehicle)}
                    disabled={Boolean(busyReport) || !period.from || !period.to || period.from > period.to}
                  >
                    {busyReport === vehicle._id ? 'Génération…' : 'Télécharger CSV'}
                  </Button>
                  <Button
                    variant="outlined"
                    startIcon={<PrintOutlined />}
                    onClick={() => printVehicleReport(vehicle)}
                    disabled={Boolean(busyReport) || !period.from || !period.to || period.from > period.to}
                  >
                    Imprimer PDF
                  </Button>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
};

export default Reports;
