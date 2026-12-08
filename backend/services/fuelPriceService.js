const NATIONAL_PRICE_URL = 'https://www.globalpetrolprices.com/Morocco/diesel_prices/';

const normalizeCityKey = (city) => String(city || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .toUpperCase()
  .replace(/[^A-Z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

const parseNationalDieselPrice = (html) => {
  const text = String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();

  const priceMatch = text.match(
    /Price\s*\(\s*MAD\s*\/\s*Liter\s*\)\s*Percent\s+change\s+Current\s+price\s+(\d+(?:[.,]\d+)?)/i
  );
  const dateMatch = text.match(/Last\s+update\s+(\d{4}-\d{2}-\d{2})/i);
  const pricePerLiter = priceMatch ? Number(priceMatch[1].replace(',', '.')) : NaN;
  const asOfDate = dateMatch ? new Date(`${dateMatch[1]}T00:00:00.000Z`) : null;

  if (!Number.isFinite(pricePerLiter) || pricePerLiter <= 0 || !asOfDate || Number.isNaN(asOfDate.getTime())) {
    throw new Error('Le prix national de diesel ou sa date sont absents de la page source');
  }

  return { pricePerLiter, asOfDate };
};

const fetchNationalDieselPrice = async () => {
  const response = await fetch(NATIONAL_PRICE_URL, {
    headers: { 'user-agent': 'SFED-TRAKING local fuel-price monitor' },
    signal: AbortSignal.timeout(15000)
  });

  if (!response.ok) {
    throw new Error(`La source nationale de prix a répondu HTTP ${response.status}`);
  }

  const data = parseNationalDieselPrice(await response.text());
  return {
    ...data,
    sourceUrl: NATIONAL_PRICE_URL,
    sourceName: 'GlobalPetrolPrices — moyenne nationale hebdomadaire'
  };
};

module.exports = {
  NATIONAL_PRICE_URL,
  normalizeCityKey,
  parseNationalDieselPrice,
  fetchNationalDieselPrice
};
