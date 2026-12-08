const parseNumber = (value) => {
  const normalized = String(value || '')
    .replace(/\s/g, '')
    .replace(',', '.');
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
};

const parseReceiptDate = (text) => {
  const match = String(text).match(/\b(\d{1,2})[/.\\-](\d{1,2})[/.\\-](\d{2,4})\b/);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const rawYear = Number(match[3]);
  const year = rawYear < 100 ? 2000 + rawYear : rawYear;
  const date = new Date(year, month - 1, day, 12);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date.toISOString();
};

const parseFuelReceipt = (text) => {
  const normalized = String(text || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ');

  const litersMatch =
    normalized.match(/(?:QTE|QUANTITE|QUANTIT[EÉ]|LITRES?|VOLUME)\D{0,18}(\d{1,4}(?:[.,]\d{1,3})?)/i) ||
    normalized.match(/\b(\d{1,4}[.,]\d{1,3})\s*(?:L|LITRE|LITRES)\b/i);
  const unitPriceMatch =
    normalized.match(/(?:P\.?\s*U\.?|PRIX(?:\s+UNITAIRE)?|PRICE)\D{0,18}(\d{1,2}[.,]\d{2,3})/i) ||
    normalized.match(/(\d{1,2}[.,]\d{2,3})\s*(?:DH|MAD)\s*(?:\/|PAR)\s*L/i);
  const totalMatch = normalized.match(
    /(?:TOTAL(?:\s*TTC)?|NET\s*(?:A|À)\s*PAYER|MONTANT)\D{0,18}(\d{1,5}[.,]\d{2})/i
  );

  return {
    liters: litersMatch ? parseNumber(litersMatch[1]) : null,
    pricePerLiter: unitPriceMatch ? parseNumber(unitPriceMatch[1]) : null,
    totalAmount: totalMatch ? parseNumber(totalMatch[1]) : null,
    occurredAt: parseReceiptDate(normalized)
  };
};

module.exports = { parseFuelReceipt, parseReceiptDate };
