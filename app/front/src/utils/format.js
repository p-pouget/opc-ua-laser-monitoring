// Affichage en français, heures en Europe/Paris (la base est en UTC).

const DATE_TIME = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  dateStyle: "short",
  timeStyle: "medium",
});

// Le serveur envoie 1601-01-01T00:00:00Z pour une date absente : affichée comme vide.
export function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return date.getUTCFullYear() <= 1601 ? "—" : DATE_TIME.format(date);
}

// Secondes → "1 h 02 min 05 s"
export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined) return "—";
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h) return `${h} h ${String(m).padStart(2, "0")} min ${String(s).padStart(2, "0")} s`;
  if (m) return `${m} min ${String(s).padStart(2, "0")} s`;
  return `${s} s`;
}

export function formatValue(value) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

// Status code OPC UA : bit de sévérité Bad (ex. BadWaitingForInitialData = 0x80320000)
export function isBad(statusCode) {
  return statusCode >= 0x80000000;
}

export function formatStatus(statusCode) {
  return statusCode === 0 ? "Good" : `0x${statusCode.toString(16).toUpperCase().padStart(8, "0")}`;
}

// Date saisie dans un <input type="datetime-local"> (heure locale du navigateur) → ISO UTC pour l'API
export function toIso(localValue) {
  return localValue ? new Date(localValue).toISOString() : "";
}
