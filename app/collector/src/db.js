// Écriture des données brutes. Si MySQL est indisponible, l'appelant logge l'erreur et continue.
import mysql from 'mysql2/promise';

const MACHINE_ID = process.env.MACHINE_ID;

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  // Les heures sont stockées en UTC.
  timezone: 'Z',
});

export function insertSignal(signal) {
  return pool.execute(
    `INSERT INTO signal_values
      (time, machine_id, node_id, name, value_bool, value_num, value_text, value_json, status_code, source_ts, server_ts)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [signal.time, MACHINE_ID, signal.nodeId, signal.name, signal.valueBool, signal.valueNum, signal.valueText, signal.valueJson,
      signal.statusCode, signal.sourceTs, signal.serverTs],
  );
}

export function insertAlarm(alarm) {
  return pool.execute(
    `INSERT INTO alarm_events
      (time, source_ts, machine_id, condition_id, alarm_identifier, source_name, message, severity, active, retain, raw)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [alarm.time, alarm.sourceTs, MACHINE_ID, alarm.conditionId, alarm.alarmIdentifier, alarm.sourceName, alarm.message,
      alarm.severity, alarm.active, alarm.retain, alarm.raw],
  );
}

export function insertStatus(state, detail) {
  return pool.execute(
    'INSERT INTO collector_status (time, machine_id, state, detail) VALUES (?, ?, ?, ?)',
    [new Date(), MACHINE_ID, state, detail],
  );
}
