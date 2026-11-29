const express = require("express");
const router = express.Router();
const { tablePool } = require("../db/configDb");
const handleError = require("../utils/handleError");
const { parsePage, parseDate } = require("../utils/params");
const signalValue = require("../utils/signalValue");

const MACHINE_ID = process.env.MACHINE_ID;
const PAGE_SIZE = 25;

const SIGNAL_COLUMNS = "id, time, node_id, name, value_bool, value_num, value_text, value_json, status_code, source_ts, server_ts";
const ALARM_COLUMNS = "id, time, source_ts, condition_id, alarm_identifier, source_name, message, severity, active, retain";
const STATUS_COLUMNS = "id, time, state, detail";

// value_* regroupées en une seule clé value
function formatSignal({ value_bool, value_num, value_text, value_json, ...row }) {
  return { ...row, value: signalValue({ value_bool, value_num, value_text, value_json }) };
}

// Les 25 dernières lignes des trois tables, fusionnées par heure de réception.
router.get("/latest", async (req, res) => {
  try {
    const [signals] = await tablePool.query(
      `SELECT ${SIGNAL_COLUMNS} FROM signal_values WHERE machine_id = ? ORDER BY time DESC, id DESC LIMIT ?`,
      [MACHINE_ID, PAGE_SIZE]
    );
    const [alarms] = await tablePool.query(
      `SELECT ${ALARM_COLUMNS} FROM alarm_events WHERE machine_id = ? ORDER BY time DESC, id DESC LIMIT ?`,
      [MACHINE_ID, PAGE_SIZE]
    );
    const [statuses] = await tablePool.query(
      `SELECT ${STATUS_COLUMNS} FROM collector_status WHERE machine_id = ? ORDER BY time DESC, id DESC LIMIT ?`,
      [MACHINE_ID, PAGE_SIZE]
    );

    const rows = [
      ...signals.map((row) => ({ table: "signal_values", ...formatSignal(row) })),
      ...alarms.map((row) => ({ table: "alarm_events", ...row })),
      ...statuses.map((row) => ({ table: "collector_status", ...row })),
    ]
      .sort((a, b) => b.time - a.time)
      .slice(0, PAGE_SIZE);

    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
});

// Une table, la plus récente en premier, 25 lignes par page, filtre optionnel ?from=&to= (to exclu).
async function listTable(req, res, table, columns, format) {
  const page = parsePage(req.query.page);
  const from = parseDate(req.query.from);
  const to = parseDate(req.query.to);
  if (page === null) return res.status(400).json({ error: "Paramètre invalide : page" });
  if (from === null) return res.status(400).json({ error: "Paramètre invalide : from" });
  if (to === null) return res.status(400).json({ error: "Paramètre invalide : to" });

  let where = "machine_id = ?";
  const params = [MACHINE_ID];
  if (from) {
    where += " AND time >= ?";
    params.push(from);
  }
  if (to) {
    where += " AND time < ?";
    params.push(to);
  }

  const [[{ total }]] = await tablePool.query(`SELECT COUNT(*) AS total FROM ${table} WHERE ${where}`, params);
  const [rows] = await tablePool.query(
    `SELECT ${columns} FROM ${table} WHERE ${where} ORDER BY time DESC, id DESC LIMIT ? OFFSET ?`,
    [...params, PAGE_SIZE, (page - 1) * PAGE_SIZE]
  ); // table et columns sont des constantes de ce fichier, jamais des valeurs reçues

  res.json({ rows: format ? rows.map(format) : rows, total, page, pageSize: PAGE_SIZE });
}

router.get("/signal-values", async (req, res) => {
  try {
    await listTable(req, res, "signal_values", SIGNAL_COLUMNS, formatSignal);
  } catch (err) {
    handleError(res, err);
  }
});

router.get("/alarm-events", async (req, res) => {
  try {
    await listTable(req, res, "alarm_events", ALARM_COLUMNS);
  } catch (err) {
    handleError(res, err);
  }
});

router.get("/collector-status", async (req, res) => {
  try {
    await listTable(req, res, "collector_status", STATUS_COLUMNS);
  } catch (err) {
    handleError(res, err);
  }
});

module.exports = router;
