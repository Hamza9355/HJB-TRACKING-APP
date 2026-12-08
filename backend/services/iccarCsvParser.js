const normalizeHeader = (value) => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const parseCsv = (content) => {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let index = 0; index < content.length; index += 1) {
    const character = content[index];

    if (character === '"') {
      if (inQuotes && content[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (character === ',' && !inQuotes) {
      row.push(field);
      field = '';
    } else if (character === '\n' && !inQuotes) {
      row.push(field.replace(/\r$/, ''));
      if (row.some((cell) => cell.trim() !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }

  if (inQuotes) {
    throw new Error('CSV icCar invalide : champ entre guillemets non terminé');
  }

  if (field !== '' || row.length > 0) {
    row.push(field.replace(/\r$/, ''));
    if (row.some((cell) => cell.trim() !== '')) rows.push(row);
  }

  return rows;
};

const numericValue = (value) => {
  const normalized = String(value || '').replace(/\s/g, '').replace(',', '.');
  const match = normalized.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;

  const number = Number(match[0]);
  return Number.isFinite(number) ? number : null;
};

const dateValue = (value) => {
  const match = String(value || '').match(
    /^(\d{2})-(\d{2})-(\d{4})[ T]+(\d{2}):(\d{2})(?::(\d{2}))?$/
  );
  if (!match) return null;

  const [, day, month, year, hour, minute, second = '0'] = match;
  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second)
  );

  return Number.isNaN(date.getTime()) ? null : date;
};

const positionValue = (value) => {
  const normalized = String(value || '').replace(/[°º]/g, '').trim();
  const match = normalized.match(
    /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/
  );
  if (!match) return { latitude: null, longitude: null };

  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    return { latitude: null, longitude: null };
  }

  return { latitude, longitude };
};

const booleanValue = (value) => {
  const normalized = String(value || '').trim().toLowerCase();
  if (['on', 'oui', 'yes', '1', 'allumé'].includes(normalized)) return true;
  if (['off', 'non', 'no', '0', 'éteint'].includes(normalized)) return false;
  return null;
};

const parseIcCarCsv = (content) => {
  const rows = parseCsv(content);
  if (rows.length === 0) {
    throw new Error('Export CSV icCar vide');
  }

  const headers = rows[0].map(normalizeHeader);
  const findColumn = (prefix) => headers.findIndex((header) => header.startsWith(prefix));
  const columns = {
    name: findColumn('nom'),
    status: findColumn('statut'),
    lastConnectedAt: findColumn('derniere connexion'),
    position: findColumn('position'),
    speedKmh: findColumn('vitesse'),
    fuelPercent: findColumn('pourcentage'),
    fuelQuantity: findColumn('quantite'),
    fuelPrice: findColumn('prix'),
    distanceKm: findColumn('distance'),
    odometerKm: findColumn('odometre'),
    engineOn: findColumn('moteur')
  };

  if (columns.name < 0 || columns.speedKmh < 0 || columns.odometerKm < 0) {
    throw new Error('Colonnes icCar manquantes : Nom, Vitesse et Odomètre sont requises');
  }

  return rows.slice(1).map((cells) => {
    const value = (column) => (column < 0 ? '' : (cells[column] || '').trim());
    const position = positionValue(value(columns.position));

    return {
      sourceName: value(columns.name),
      status: value(columns.status) || null,
      lastConnectedAt: dateValue(value(columns.lastConnectedAt)),
      latitude: position.latitude,
      longitude: position.longitude,
      speedKmh: numericValue(value(columns.speedKmh)),
      fuelPercent: numericValue(value(columns.fuelPercent)),
      fuelQuantity: numericValue(value(columns.fuelQuantity)),
      fuelPrice: numericValue(value(columns.fuelPrice)),
      distanceKm: numericValue(value(columns.distanceKm)),
      odometerKm: numericValue(value(columns.odometerKm)),
      engineOn: booleanValue(value(columns.engineOn))
    };
  }).filter((reading) => reading.sourceName);
};

module.exports = { parseIcCarCsv, parseCsv };
