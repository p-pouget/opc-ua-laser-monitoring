const express = require("express");
const helmet = require("helmet");
const server = express();

server.use(helmet()); // Headers HTTP sécurisés

// ── Routes ────────────────────────────────────────────────
server.get("/health", (req, res) => {
  res.json({ status: "ok", message: "olm-api opérationnel", machineId: process.env.MACHINE_ID }); // machineId affiché dans la barre de navigation
});

const liveRoute = require("./routes/live.route");
server.use("/api/live", liveRoute);

const historyRoute = require("./routes/history.route");
server.use("/api/history", historyRoute);

const programsRoute = require("./routes/programs.route");
server.use("/api/programs", programsRoute);

// ── 404 catch-all (toujours en dernier) ──────────────────
server.use((req, res) => {
  res.status(404).json({ error: "introuvable" });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`Serveur démarré sur le port ${PORT}`);
});

process.on("SIGTERM", () => process.exit(0)); // Arrêt immédiat sur docker compose stop
