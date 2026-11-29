const express = require("express");
const router = express.Router();
const { tablePool } = require("../db/configDb");
const handleError = require("../utils/handleError");
const signalValue = require("../utils/signalValue");

const MACHINE_ID = process.env.MACHINE_ID;

// État à l'instant T : dernière valeur de chaque nœud, alarmes actives, état du collecteur.
router.get("/", async (req, res) => {
  try {
    const [signalRows] = await tablePool.query(
      `SELECT s.id, s.time, s.node_id, s.name, s.value_bool, s.value_num, s.value_text, s.value_json, s.status_code, s.source_ts
       FROM signal_values s
       JOIN (SELECT node_id, MAX(time) AS time FROM signal_values WHERE machine_id = ? GROUP BY node_id) last
         ON s.node_id = last.node_id AND s.time = last.time
       WHERE s.machine_id = ?
       ORDER BY s.id`,
      [MACHINE_ID, MACHINE_ID]
    ); // MAX(time) par nœud utilise l'index (machine_id, node_id, time)

    // Plusieurs lignes possibles à la même milliseconde : la dernière insérée (id le plus grand) l'emporte.
    const signals = {};
    for (const row of signalRows) {
      signals[row.node_id] = {
        name: row.name,
        value: signalValue(row),
        statusCode: row.status_code,
        time: row.time,
        sourceTime: row.source_ts,
      };
    }

    // Une alarme est active si son dernier événement (par condition) est actif avec retain = 1.
    // active = 1 et retain = 0 : message d'information ponctuel (jamais désactivé), pas une alarme.
    const [activeAlarms] = await tablePool.query(
      `SELECT a.id, a.time, a.source_ts, a.alarm_identifier, a.source_name, a.message, a.severity
       FROM alarm_events a
       JOIN (SELECT condition_id, MAX(id) AS id FROM alarm_events WHERE machine_id = ? GROUP BY condition_id) last
         ON a.id = last.id
       WHERE a.active = 1 AND a.retain = 1
       ORDER BY a.time DESC`,
      [MACHINE_ID]
    );

    const [statusRows] = await tablePool.query(
      `SELECT time, state, detail FROM collector_status WHERE machine_id = ? ORDER BY time DESC, id DESC LIMIT 1`,
      [MACHINE_ID]
    );

    const [[{ lastDataTime }]] = await tablePool.query(
      `SELECT MAX(time) AS lastDataTime FROM signal_values WHERE machine_id = ?`,
      [MACHINE_ID]
    );

    res.json({
      machineId: MACHINE_ID,
      collector: statusRows[0] ?? null,
      lastDataTime,
      signals,
      activeAlarms,
    });
  } catch (err) {
    handleError(res, err);
  }
});

module.exports = router;
