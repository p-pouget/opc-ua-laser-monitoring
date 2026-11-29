// Une seule des quatre colonnes value_* est remplie par le collecteur : on la renvoie sous une seule clé.
function signalValue(row) {
  if (row.value_bool !== null) return Boolean(row.value_bool); // mysql2 renvoie BOOLEAN en 0 / 1
  if (row.value_num !== null) return row.value_num;
  if (row.value_text !== null) return row.value_text;
  return row.value_json; // déjà converti en objet par mysql2, ou null
}

module.exports = signalValue;
