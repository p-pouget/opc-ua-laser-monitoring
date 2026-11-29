const express = require("express");
const router = express.Router();
const { tablePool } = require("../db/configDb");
const handleError = require("../utils/handleError");
const { parseDate } = require("../utils/params");

const MACHINE_ID = process.env.MACHINE_ID;

// NodeIds TRUMPF (stables). Les temps sont en secondes et repartent de 0 à chaque lancement.
const NAME_NODE = "32";
const STATE_NODES = {
  "35.Running": "running",
  "35.StoppedOperator": "stoppedOperator",
  "35.StoppedMalfunction": "stoppedMalfunction",
  "35.Aborted": "aborted",
  "35.Ended": "ended",
};
const TIME_NODES = {
  "43.GrossRunTime": "grossRunTime",
  "43.NetRunTime": "netRunTime",
  "43.NetProcessingTime": "netProcessingTime",
  "59": "beamOnTime",
};
const BAD_STATUS = 0x80000000; // Bit de sévérité Bad d'un status code OPC UA

// Liste des programmes reçus (nœud 32).
router.get("/", async (req, res) => {
  try {
    const [rows] = await tablePool.query(
      `SELECT DISTINCT value_text AS name FROM signal_values
       WHERE machine_id = ? AND node_id = ? AND value_text IS NOT NULL ORDER BY name`,
      [MACHINE_ID, NAME_NODE]
    );
    res.json(rows.map((row) => row.name));
  } catch (err) {
    handleError(res, err);
  }
});

// Valeur de chaque nœud juste avant le début de la période, pour partir d'un état connu.
async function stateBefore(from) {
  const state = { name: null, running: false, stoppedOperator: false, stoppedMalfunction: false, aborted: false, ended: false };
  for (const nodeId of [NAME_NODE, ...Object.keys(STATE_NODES)]) {
    const [rows] = await tablePool.query(
      `SELECT value_bool, value_text FROM signal_values
       WHERE machine_id = ? AND node_id = ? AND time < ? AND status_code < ?
       ORDER BY time DESC, id DESC LIMIT 1`,
      [MACHINE_ID, nodeId, from, BAD_STATUS]
    );
    if (!rows[0]) continue;
    if (nodeId === NAME_NODE) state.name = rows[0].value_text;
    else state[STATE_NODES[nodeId]] = Boolean(rows[0].value_bool);
  }
  return state;
}

// Découpe la période en lancements.
// Les changements de même horodatage arrivent ensemble (souvent en rafale) : ils sont appliqués en bloc,
// puis l'état obtenu est comparé à l'état précédent.
// - début : Running passe à 1 hors lancement ; le programme est le dernier nom reçu (nœud 32)
// - fin : Ended ou Aborted passe à 1
// - arrêt : Running passe de 1 à 0 sans fin ; classé opérateur ou défaut si StoppedOperator ou StoppedMalfunction est à 1
// Un lancement commencé avant la période est ignoré ; un lancement non terminé à la fin de la période a end = null.
function splitRuns(events, initial) {
  const runs = [];
  const state = { ...initial };
  let inRun = state.running || state.stoppedOperator || state.stoppedMalfunction;
  let current = null; // null pendant un lancement commencé avant la période

  for (let i = 0; i < events.length; ) {
    const time = events[i].time;
    const group = [];
    while (i < events.length && events[i].time.getTime() === time.getTime()) group.push(events[i++]);

    const prev = { ...state };
    const times = {};
    for (const event of group) {
      if (event.status_code >= BAD_STATUS) continue; // pas de valeur (ex. BadWaitingForInitialData)
      if (event.node_id === NAME_NODE) state.name = event.value_text;
      else if (STATE_NODES[event.node_id]) state[STATE_NODES[event.node_id]] = Boolean(event.value_bool);
      else if (TIME_NODES[event.node_id]) times[TIME_NODES[event.node_id]] = event.value_num;
    }

    const aborted = state.aborted && !prev.aborted;
    const ended = (state.ended && !prev.ended) || aborted;
    const started = !inRun && state.running && !prev.running;

    if (current) {
      Object.assign(current, times);
      if (prev.running && !state.running && !ended) {
        current.stops += 1;
        if (state.stoppedMalfunction) current.malfunctionStops += 1;
        else if (state.stoppedOperator) current.operatorStops += 1;
      }
    }
    if (ended && inRun) {
      if (current) runs.push({ ...current, end: time, endState: aborted ? "aborted" : "ended" });
      inRun = false;
      current = null;
    }
    if (started) {
      inRun = true;
      current = {
        program: state.name,
        start: time,
        end: null,
        endState: null,
        grossRunTime: null,
        netRunTime: null,
        netProcessingTime: null,
        beamOnTime: null,
        stops: 0,
        operatorStops: 0,
        malfunctionStops: 0,
        alarmCount: 0,
      };
    }
  }
  if (current) runs.push(current);
  return runs;
}

function sum(runs, key) {
  const values = runs.map((run) => run[key]).filter((value) => value !== null);
  return values.length ? values.reduce((a, b) => a + b, 0) : null;
}

function average(runs, key) {
  const values = runs.map((run) => run[key]).filter((value) => value !== null);
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

// Synthèse d'un programme sur une période : ?name=&from=&to= (to exclu).
router.get("/report", async (req, res) => {
  try {
    const { name } = req.query;
    const from = parseDate(req.query.from);
    const to = parseDate(req.query.to);
    if (!name) return res.status(400).json({ error: "Paramètre manquant : name" });
    if (!from) return res.status(400).json({ error: "Paramètre invalide ou manquant : from" });
    if (!to) return res.status(400).json({ error: "Paramètre invalide ou manquant : to" });
    if (from >= to) return res.status(400).json({ error: "from doit être avant to" });

    const [events] = await tablePool.query(
      `SELECT time, node_id, value_bool, value_num, value_text, status_code FROM signal_values
       WHERE machine_id = ? AND node_id IN (?) AND time >= ? AND time < ?
       ORDER BY time, id`,
      [MACHINE_ID, [NAME_NODE, ...Object.keys(STATE_NODES), ...Object.keys(TIME_NODES)], from, to]
    );

    const runs = splitRuns(events, await stateBefore(from)).filter((run) => run.program === name);

    // Alarmes activées pendant un lancement de ce programme (active = 1 et retain = 1 ;
    // active = 1 et retain = 0 est un message d'information ponctuel, pas une alarme)
    const [activations] = await tablePool.query(
      `SELECT id, time, source_ts, alarm_identifier, source_name, message, severity FROM alarm_events
       WHERE machine_id = ? AND active = 1 AND retain = 1 AND time >= ? AND time < ? ORDER BY time`,
      [MACHINE_ID, from, to]
    );
    const alarms = activations.filter((alarm) => {
      const run = runs.find((r) => alarm.time >= r.start && alarm.time < (r.end ?? to));
      if (run) run.alarmCount += 1;
      return Boolean(run);
    });

    const counts = new Map();
    for (const alarm of alarms) {
      const key = alarm.alarm_identifier ?? alarm.message;
      const entry = counts.get(key) ?? { alarmIdentifier: alarm.alarm_identifier, message: alarm.message, count: 0 };
      entry.count += 1;
      counts.set(key, entry);
    }
    const topAlarms = [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 10);

    res.json({
      name,
      from,
      to,
      summary: {
        launches: runs.length,
        ended: runs.filter((run) => run.endState === "ended").length,
        aborted: runs.filter((run) => run.endState === "aborted").length,
        unfinished: runs.filter((run) => run.endState === null).length,
        grossRunTime: sum(runs, "grossRunTime"),
        netRunTime: sum(runs, "netRunTime"),
        netProcessingTime: sum(runs, "netProcessingTime"),
        beamOnTime: sum(runs, "beamOnTime"), // null si le nœud 59 n'a jamais de valeur
        averageGrossRunTime: average(runs, "grossRunTime"),
        averageNetProcessingTime: average(runs, "netProcessingTime"),
        stops: sum(runs, "stops") ?? 0,
        operatorStops: sum(runs, "operatorStops") ?? 0,
        malfunctionStops: sum(runs, "malfunctionStops") ?? 0,
        alarmCount: alarms.length,
      },
      runs,
      alarms,
      topAlarms,
    });
  } catch (err) {
    handleError(res, err);
  }
});

module.exports = router;
