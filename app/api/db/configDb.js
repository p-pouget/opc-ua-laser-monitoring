const mysql = require("mysql2/promise");

// Compte api_ro : lecture seule (SELECT). La base et les tables sont créées par db/migrate.sh, pas par l'API.
const tablePool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true, // File d'attente = true sinon (false) echoue immédiatement
  connectionLimit: 5, // Nombre de connexions simultanées. Au dela = file d'attente
  queueLimit: 0, // 0 = file d'attente illimitée
  timezone: "Z", // Heures stockées en UTC par le collecteur
});

module.exports = { tablePool };
