// Validation des paramètres de requête. null = paramètre présent mais invalide.

function parsePage(value) {
  if (value === undefined) return 1;
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 ? page : null;
}

function parseDate(value) {
  if (value === undefined) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

module.exports = { parsePage, parseDate };
