const { spawn } = require('child_process');
const express = require('express');
const fs = require('fs/promises');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const os = require('os');
const path = require('path');
const Alert = require('../models/Alert');
const FuelFillup = require('../models/FuelFillup');
const FuelPrice = require('../models/FuelPrice');
const Vehicle = require('../models/Vehicle');
const { calculateFuelIntervals } = require('../services/fuelAnalytics');
const { parseFuelReceipt } = require('../services/fuelReceiptParser');
const {
  NATIONAL_PRICE_URL,
  fetchNationalDieselPrice,
  normalizeCityKey
} = require('../services/fuelPriceService');

const router = express.Router();
const NATIONAL_CITY_KEY = '__MOROCCO__';
const NATIONAL_PRICE_REFRESH_MS = 24 * 60 * 60 * 1000;
const CITY_PRICE_FRESH_DAYS = 30;
const OCR_MAX_BYTES = 8 * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: OCR_MAX_BYTES, files: 1 },
  fileFilter: (req, file, callback) => {
    const supportedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!supportedTypes.includes(file.mimetype)) {
      return callback(new Error('Formats OCR acceptés : JPEG, PNG, WebP et PDF'));
    }
    return callback(null, true);
  }
});

const authenticate = (req, res, next) => {
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Authentification requise' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret_key_hjb');
    req.userId = decoded.id;
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Jeton invalide ou expiré' });
  }
};

const handleReceiptUpload = (req, res, next) => {
  upload.single('receipt')(req, res, (error) => {
    if (!error) return next();
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ error: error.message });
  });
};

const isSupportedReceipt = (buffer) => {
  const png = buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = buffer.length >= 3 &&
    buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const webp = buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP';
  const pdf = buffer.length >= 5 && buffer.toString('ascii', 0, 5) === '%PDF-';
  return png || jpeg || webp || pdf;
};

const runCommand = (command, args, input, timeoutMs = 30000) => new Promise((resolve, reject) => {
  const child = spawn(command, args, { windowsHide: true });
  let output = '';
  let stderr = '';
  let settled = false;

  const finish = (error, text) => {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    if (error) {
      error.command = command;
      reject(error);
    } else {
      resolve(text);
    }
  };

  const timeout = setTimeout(() => {
    child.kill();
    finish(new Error('OCR_TIMEOUT'));
  }, timeoutMs);

  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    output += chunk;
    if (output.length > 1000000) {
      child.kill();
      finish(new Error('OCR_OUTPUT_TOO_LARGE'));
    }
  });
  child.stderr.on('data', (chunk) => {
    stderr += chunk.slice(0, 8192);
  });
  child.on('error', (error) => finish(error));
  child.on('close', (code) => {
    if (code !== 0) {
      return finish(new Error(stderr.trim() || `La commande OCR a échoué avec le code ${code}`));
    }
    return finish(null, output.trim());
  });
  child.stdin.on('error', (error) => finish(error));
  child.stdin.end(input);
});

const runTesseract = async (image) => {
  const language = process.env.TESSERACT_LANGUAGES || 'fra+eng';
  const command = process.env.TESSERACT_PATH || 'tesseract';
  return runCommand(command, ['stdin', 'stdout', '-l', language, '--psm', '6'], image);
};

const runLocalOcr = async (receipt) => {
  if (receipt.subarray(0, 5).toString('ascii') !== '%PDF-') {
    return runTesseract(receipt);
  }

  const pdftotext = process.env.PDFTOTEXT_PATH || 'pdftotext';
  const extractedText = await runCommand(
    pdftotext,
    ['-f', '1', '-l', '3', '-layout', '-', '-'],
    receipt,
    20000
  );
  if (extractedText.length >= 20) return extractedText;

  const temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'sfed-fuel-ocr-'));
  try {
    const pdfPath = path.join(temporaryDirectory, 'ticket.pdf');
    const imagePrefix = path.join(temporaryDirectory, 'page');
    await fs.writeFile(pdfPath, receipt);
    await runCommand(
      process.env.PDFTOPPM_PATH || 'pdftoppm',
      ['-f', '1', '-l', '1', '-scale-to', '2200', '-png', '-singlefile', pdfPath, imagePrefix],
      Buffer.alloc(0),
      20000
    );
    return await runTesseract(await fs.readFile(`${imagePrefix}.png`));
  } finally {
    await fs.rm(temporaryDirectory, { recursive: true, force: true });
  }
};

const roundMoney = (value) => Math.round(value * 100) / 100;
const asFiniteNumber = (value) => {
  if (value === '' || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const getNationalPrice = async () => {
  let nationalPrice = await FuelPrice.findOne({
    fuelType: 'DIESEL',
    cityKey: NATIONAL_CITY_KEY
  }).lean();
  let refreshError = null;
  const isExpired = !nationalPrice ||
    Date.now() - new Date(nationalPrice.fetchedAt).getTime() >= NATIONAL_PRICE_REFRESH_MS;

  if (isExpired) {
    try {
      const current = await fetchNationalDieselPrice();
      nationalPrice = await FuelPrice.findOneAndUpdate(
        { fuelType: 'DIESEL', cityKey: NATIONAL_CITY_KEY },
        {
          $set: {
            city: 'Maroc',
            pricePerLiter: current.pricePerLiter,
            source: 'national-public-source',
            sourceName: current.sourceName,
            sourceUrl: current.sourceUrl,
            asOfDate: current.asOfDate,
            fetchedAt: new Date()
          }
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      ).lean();
    } catch (error) {
      console.error('Échec de rafraîchissement du prix national du diesel:', error.message);
      refreshError = 'La source externe du prix national est momentanément indisponible.';
    }
  }

  return {
    nationalPrice,
    refreshError,
    nationalPriceStale: Boolean(nationalPrice) &&
      Date.now() - new Date(nationalPrice.fetchedAt).getTime() >= NATIONAL_PRICE_REFRESH_MS
  };
};

const buildDashboard = async () => {
  const [vehicles, records, cityPrices, national] = await Promise.all([
    Vehicle.find({ type: 'VOITURE_SERVICE' }).sort({ registration_number: 1 }).lean(),
    FuelFillup.find({}).sort({ occurredAt: -1 }).limit(100).populate(
      'vehicleId',
      'registration_number manufacturer model'
    ).lean(),
    FuelPrice.find({
      fuelType: 'DIESEL',
      cityKey: { $ne: NATIONAL_CITY_KEY }
    }).sort({ asOfDate: -1 }).lean(),
    getNationalPrice()
  ]);
  const recordsByVehicle = new Map();
  const now = Date.now();

  records.forEach((record) => {
    const vehicleId = String(record.vehicleId?._id || record.vehicleId);
    if (!recordsByVehicle.has(vehicleId)) recordsByVehicle.set(vehicleId, []);
    recordsByVehicle.get(vehicleId).push(record);
  });

  const pricesByCity = new Map(cityPrices.map((price) => [price.cityKey, price]));
  const cityFreshnessMs = CITY_PRICE_FRESH_DAYS * 24 * 60 * 60 * 1000;
  const vehicleSummaries = vehicles.map((vehicle) => {
    const vehicleRecords = recordsByVehicle.get(String(vehicle._id)) || [];
    const latestRecord = vehicleRecords[0] || null;
    const cityKey = normalizeCityKey(latestRecord?.city);
    const cityPrice = cityKey ? pricesByCity.get(cityKey) : null;
    const hasFreshCityPrice = Boolean(cityPrice) &&
      now - new Date(cityPrice.asOfDate).getTime() <= cityFreshnessMs;
    const appliedPrice = hasFreshCityPrice ? cityPrice : national.nationalPrice;
    const latestConsumption = vehicleRecords.find(
      (record) => record.consumptionLPer100Km != null
    )?.consumptionLPer100Km ?? null;

    return {
      _id: vehicle._id,
      registration_number: vehicle.registration_number,
      manufacturer: vehicle.manufacturer,
      model: vehicle.model,
      lastRefuelCity: latestRecord?.city || null,
      lastFillupAt: latestRecord?.occurredAt || null,
      consumptionLPer100Km: latestConsumption,
      averageCostPer100Km: latestConsumption != null && appliedPrice
        ? roundMoney(latestConsumption * appliedPrice.pricePerLiter)
        : null,
      appliedPrice: appliedPrice ? {
        pricePerLiter: appliedPrice.pricePerLiter,
        city: appliedPrice.city,
        source: appliedPrice.source,
        asOfDate: appliedPrice.asOfDate,
        isCitySpecific: appliedPrice.source === 'station-receipt',
        isStale: appliedPrice === cityPrice && !hasFreshCityPrice
      } : null,
      recentFillups: vehicleRecords.slice(0, 5)
    };
  });

  const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
  const recentRecords = records.filter(
    (record) => new Date(record.occurredAt).getTime() >= thirtyDaysAgo
  );
  const totalLiters30Days = recentRecords.reduce((sum, record) => sum + record.liters, 0);
  const totalSpend30Days = recentRecords.reduce((sum, record) => sum + record.totalAmount, 0);
  const calculatedIntervals = records.filter((record) => record.consumptionLPer100Km != null);

  return {
    source: {
      name: national.nationalPrice?.sourceName || 'GlobalPetrolPrices',
      url: NATIONAL_PRICE_URL,
      updateFrequency: 'hebdomadaire',
      nationalPrice: national.nationalPrice,
      nationalPriceStale: national.nationalPriceStale,
      refreshError: national.refreshError
    },
    cityPrices: cityPrices.map((price) => ({
      city: price.city,
      pricePerLiter: price.pricePerLiter,
      source: price.source,
      station: price.station || null,
      asOfDate: price.asOfDate,
      isCurrent: now - new Date(price.asOfDate).getTime() <= cityFreshnessMs
    })),
    summary: {
      totalSpend30Days: roundMoney(totalSpend30Days),
      totalLiters30Days: Math.round(totalLiters30Days * 100) / 100,
      averageConsumptionLPer100Km: calculatedIntervals.length > 0
        ? Math.round(
          calculatedIntervals.reduce((sum, record) => sum + record.consumptionLPer100Km, 0) /
          calculatedIntervals.length * 100
        ) / 100
        : null,
      calculatedIntervals: calculatedIntervals.length,
      anomalyCount: recentRecords.filter((record) => record.isAnomaly).length
    },
    vehicles: vehicleSummaries,
    records
  };
};

router.post('/ocr', authenticate, handleReceiptUpload, async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Ajoute un ticket en image ou en PDF.' });
  if (!isSupportedReceipt(req.file.buffer)) {
    return res.status(400).json({ error: 'Le fichier transmis n’est pas une image ou un PDF pris en charge.' });
  }

  try {
    const text = await runLocalOcr(req.file.buffer);
    if (!text) return res.status(422).json({ error: 'Aucun texte lisible sur le ticket.' });
    return res.json({ fields: parseFuelReceipt(text), text });
  } catch (error) {
    if (error.code === 'ENOENT' && error.command === 'tesseract') {
      return res.status(503).json({
        error: 'Tesseract OCR est introuvable. Configure TESSERACT_PATH sur ce poste.'
      });
    }
    if (error.code === 'ENOENT') {
      return res.status(503).json({
        error: 'Les outils locaux pdftotext et pdftoppm sont requis pour lire les factures PDF.'
      });
    }
    console.error('Échec OCR local du ticket carburant:', error.message);
    const status = error.message === 'OCR_TIMEOUT' ? 504 : 500;
    return res.status(status).json({ error: 'Impossible de lire ce ticket avec l’OCR local.' });
  }
});

router.get('/dashboard', authenticate, async (req, res) => {
  try {
    return res.json(await buildDashboard());
  } catch (error) {
    console.error('Erreur de chargement du tableau carburant:', error.message);
    return res.status(500).json({ error: 'Impossible de charger le suivi carburant.' });
  }
});

router.get('/records', authenticate, async (req, res) => {
  const filter = {};
  if (req.query.vehicleId) {
    if (!/^[a-f\d]{24}$/i.test(req.query.vehicleId)) {
      return res.status(400).json({ error: 'Identifiant véhicule invalide.' });
    }
    filter.vehicleId = req.query.vehicleId;
  }

  try {
    const records = await FuelFillup.find(filter)
      .sort({ occurredAt: -1 })
      .limit(200)
      .populate('vehicleId', 'registration_number manufacturer model')
      .lean();
    return res.json(records);
  } catch (error) {
    return res.status(500).json({ error: 'Impossible de charger les tickets carburant.' });
  }
});

router.post('/records', authenticate, async (req, res) => {
  const { vehicleId, city, occurredAt, liters: litersInput, totalAmount: totalInput } = req.body;
  const liters = asFiniteNumber(litersInput);
  const totalAmountInput = asFiniteNumber(totalInput);
  const unitPriceInput = asFiniteNumber(req.body.pricePerLiter);
  const odometerKm = asFiniteNumber(req.body.odometerKm);
  const date = occurredAt ? new Date(occurredAt) : null;

  if (!/^[a-f\d]{24}$/i.test(String(vehicleId || ''))) {
    return res.status(400).json({ error: 'Sélectionne une voiture de service valide.' });
  }
  if (typeof city !== 'string' || !city.trim() || city.trim().length > 100) {
    return res.status(400).json({ error: 'La ville du ticket est requise (100 caractères maximum).' });
  }
  if (!normalizeCityKey(city)) {
    return res.status(400).json({ error: 'La ville du ticket contient un nom invalide.' });
  }
  if (!liters || liters <= 0 || liters > 1000) {
    return res.status(400).json({ error: 'La quantité en litres doit être supérieure à zéro.' });
  }
  if (!date || Number.isNaN(date.getTime())) {
    return res.status(400).json({ error: 'La date du ravitaillement est invalide.' });
  }
  if (odometerKm === null || odometerKm < 0 || odometerKm > 1000000000) {
    return res.status(400).json({ error: 'Le kilométrage au ravitaillement est requis.' });
  }

  const totalAmount = totalAmountInput !== null
    ? totalAmountInput
    : unitPriceInput !== null ? roundMoney(liters * unitPriceInput) : null;
  const pricePerLiter = unitPriceInput !== null
    ? unitPriceInput
    : totalAmount !== null ? roundMoney(totalAmount / liters) : null;
  if (
    totalAmount === null || totalAmount <= 0 || totalAmount > 100000 ||
    pricePerLiter === null || pricePerLiter <= 0 || pricePerLiter > 1000
  ) {
    return res.status(400).json({
      error: 'Saisis le montant payé ou le prix au litre, avec une quantité valide.'
    });
  }
  if (req.body.fullTank !== undefined && typeof req.body.fullTank !== 'boolean') {
    return res.status(400).json({ error: 'Le champ plein doit être une valeur oui/non.' });
  }

  const thresholdPercent = Number(process.env.FUEL_ANOMALY_THRESHOLD_PERCENT || 15);
  if (!Number.isFinite(thresholdPercent) || thresholdPercent <= 0 || thresholdPercent > 200) {
    return res.status(500).json({ error: 'FUEL_ANOMALY_THRESHOLD_PERCENT doit être entre 0 et 200.' });
  }

  try {
    const vehicle = await Vehicle.findOne({ _id: vehicleId, type: 'VOITURE_SERVICE' });
    if (!vehicle) return res.status(404).json({ error: 'Voiture de service introuvable.' });

    const record = await FuelFillup.create({
      vehicleId,
      occurredAt: date,
      city: city.trim(),
      station: typeof req.body.station === 'string' ? req.body.station.trim().slice(0, 150) : '',
      liters,
      pricePerLiter,
      totalAmount,
      odometerKm,
      fullTank: req.body.fullTank === true,
      source: req.body.source === 'ocr' ? 'ocr' : 'manual',
      createdBy: req.userId
    });
    const cityKey = normalizeCityKey(record.city);
    const knownCityPrice = await FuelPrice.findOne({
      fuelType: 'DIESEL',
      cityKey
    });

    if (!knownCityPrice || record.occurredAt >= knownCityPrice.asOfDate) {
      await FuelPrice.findOneAndUpdate(
        { fuelType: 'DIESEL', cityKey },
        {
          $set: {
            city: record.city,
            pricePerLiter,
            source: 'station-receipt',
            sourceName: 'Ticket de station saisi et confirmé',
            station: record.station,
            asOfDate: record.occurredAt,
            fetchedAt: new Date()
          }
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }

    const vehicleRecords = await FuelFillup.find({ vehicleId })
      .sort({ occurredAt: 1, createdAt: 1 })
      .lean();
    const intervals = calculateFuelIntervals(vehicleRecords, thresholdPercent);
    const alertsCreated = [];

    for (const interval of intervals) {
      await FuelFillup.updateOne(
        { _id: interval.fillupId },
        {
          $set: {
            consumptionLPer100Km: interval.consumptionLPer100Km,
            baselineLPer100Km: interval.baselineLPer100Km,
            isAnomaly: interval.isAnomaly,
            anomalyThresholdPercent: interval.thresholdPercent
          }
        }
      );

      if (!interval.isAnomaly) continue;
      const existingAlert = await Alert.findOne({ fuelRecordId: interval.fillupId, type: 'carburant' });
      if (existingAlert) continue;

      const alert = await Alert.create({
        type: 'carburant',
        vehicleId,
        fuelRecordId: interval.fillupId,
        titre: 'Surconsommation détectée',
        description:
          `${vehicle.registration_number} a consommé ${interval.consumptionLPer100Km} L/100 km, ` +
          `soit plus de ${interval.thresholdPercent}% au-dessus de sa référence ` +
          `(${interval.baselineLPer100Km} L/100 km).`,
        sévérité: interval.consumptionLPer100Km >= interval.baselineLPer100Km * 1.3
          ? 'élevée'
          : 'moyenne',
        valeur_alerte: interval.consumptionLPer100Km,
        valeur_seuil: interval.baselineLPer100Km * (1 + interval.thresholdPercent / 100),
        localisation: {
          latitude: vehicle.location?.latitude,
          longitude: vehicle.location?.longitude
        }
      });
      alertsCreated.push(alert);
      if (req.io) req.io.emit('new_alert', alert);
    }

    const savedRecord = await FuelFillup.findById(record._id)
      .populate('vehicleId', 'registration_number manufacturer model')
      .lean();
    if (req.io) req.io.emit('fuel-record-created', savedRecord);

    return res.status(201).json({
      record: savedRecord,
      analysis: intervals.find((interval) => interval.fillupId === String(record._id)) || null,
      alertsCreated: alertsCreated.length
    });
  } catch (error) {
    console.error('Erreur d’enregistrement du ticket carburant:', error.message);
    return res.status(500).json({ error: 'Impossible d’enregistrer ce ticket carburant.' });
  }
});

router.post('/prices/refresh', authenticate, async (req, res) => {
  try {
    const current = await fetchNationalDieselPrice();
    const price = await FuelPrice.findOneAndUpdate(
      { fuelType: 'DIESEL', cityKey: NATIONAL_CITY_KEY },
      {
        $set: {
          city: 'Maroc',
          pricePerLiter: current.pricePerLiter,
          source: 'national-public-source',
          sourceName: current.sourceName,
          sourceUrl: current.sourceUrl,
          asOfDate: current.asOfDate,
          fetchedAt: new Date()
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    return res.json(price);
  } catch (error) {
    console.error('Échec de rafraîchissement manuel du prix national:', error.message);
    return res.status(502).json({ error: 'La source externe du prix national est indisponible.' });
  }
});

module.exports = router;
