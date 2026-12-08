const os = require('os');
const path = require('path');
const fs = require('fs');
require('dotenv').config();
const { chromium } = require('playwright');
const { parseIcCarCsv } = require('../services/iccarCsvParser');

const ICCAR_BASE_URL = 'https://app.iccar.net';
const API_BASE_URL = (process.env.HJB_TRACKING_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
const SYNC_TOKEN = process.env.ICCAR_SYNC_TOKEN;
const intervalSeconds = Number(process.env.ICCAR_SYNC_INTERVAL_SECONDS || 1);
const PROFILE_DIRECTORY = path.join(os.homedir(), '.hjb-tracking', 'iccar-profile');

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

const ensureAuthenticated = async (page) => {
  await page.goto(`${ICCAR_BASE_URL}/objects/list`, { waitUntil: 'domcontentloaded' });
  if (!new URL(page.url()).pathname.startsWith('/login')) return;

  console.log('Connecte-toi à icCar dans la fenêtre ouverte. Le mot de passe n’est pas enregistré par cet agent.');
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 0 });
  await page.goto(`${ICCAR_BASE_URL}/objects/list`, { waitUntil: 'domcontentloaded' });
};

const getCsv = async (context) => {
  const response = await context.request.get(`${ICCAR_BASE_URL}/objects/list/data?action=csv`, {
    timeout: 30000
  });
  const contentType = response.headers()['content-type'] || '';

  if (!response.ok() || !contentType.includes('text/csv')) {
    throw new Error('Export CSV icCar indisponible ou session expirée');
  }

  return response.text();
};

const sendReadings = async (readings) => {
  const response = await fetch(`${API_BASE_URL}/iccar/sync`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-iccar-sync-token': SYNC_TOKEN
    },
    body: JSON.stringify({ collectedAt: new Date().toISOString(), readings })
  });

  const responseBody = await response.text();
  let result;
  try {
    result = JSON.parse(responseBody);
  } catch (error) {
    throw new Error(`L’API HJB a retourné une réponse invalide (HTTP ${response.status})`);
  }
  if (!response.ok) {
    throw new Error(result.error || `L’API HJB a répondu ${response.status}`);
  }
  return result;
};

const main = async () => {
  if (!SYNC_TOKEN) {
    throw new Error('Configure ICCAR_SYNC_TOKEN dans l’environnement avant de lancer l’agent');
  }
  if (!Number.isInteger(intervalSeconds) || intervalSeconds < 1 || intervalSeconds > 3600) {
    throw new Error('ICCAR_SYNC_INTERVAL_SECONDS doit être compris entre 1 et 3600');
  }

  const apiUrl = new URL(API_BASE_URL);
  const isLoopback = ['localhost', '127.0.0.1', '::1'].includes(apiUrl.hostname);
  if (apiUrl.protocol !== 'https:' && !isLoopback) {
    throw new Error('L’URL HJB distante doit utiliser HTTPS');
  }

  fs.mkdirSync(PROFILE_DIRECTORY, { recursive: true });
  const context = await chromium.launchPersistentContext(PROFILE_DIRECTORY, {
    headless: false,
    acceptDownloads: false
  });

  try {
    const page = context.pages()[0] || await context.newPage();
    await ensureAuthenticated(page);
    console.log(`Agent icCar actif. Lecture de l’export toutes les ${intervalSeconds} seconde(s).`);
    let consecutiveFailures = 0;
    let lastStatusLogAt = 0;

    while (true) {
      let nextDelay = intervalSeconds * 1000;
      try {
        const csv = await getCsv(context);
        const readings = parseIcCarCsv(csv);
        const result = await sendReadings(readings);
        consecutiveFailures = 0;
        const allReadingsUnmatched = result.imported === 0 &&
          result.unchanged === 0 &&
          result.unmatched.length + result.ambiguous.length > 0;
        if (allReadingsUnmatched) {
          nextDelay = Math.max(nextDelay, 30000);
        }

        if (Date.now() - lastStatusLogAt >= 30000) {
          console.log(
            `icCar : ${result.imported} mesure(s) mise(s) à jour, ` +
            `${result.unchanged} inchangée(s), ${result.unmatched.length} véhicule(s) non associé(s).`
          );
          lastStatusLogAt = Date.now();
          if (result.ambiguous.length > 0) {
            console.warn(`${result.ambiguous.length} association(s) ambiguë(s) ignorée(s).`);
          }
        }
      } catch (error) {
        console.error(`Synchronisation icCar échouée : ${error.message}`);
        consecutiveFailures = Math.min(consecutiveFailures + 1, 6);
        nextDelay = Math.min(intervalSeconds * 1000 * (2 ** consecutiveFailures), 60000);
        if (error.message.includes('session expirée')) {
          await ensureAuthenticated(page);
        }
      }

      await delay(nextDelay);
    }
  } finally {
    await context.close();
  }
};

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
