// Collecteur en lecture seule : abonnements aux signaux et aux alarmes, avec reconnexion.
// Seul appel de méthode autorisé : ConditionRefresh.
import { readFileSync } from 'node:fs';
import { AttributeIds, DataType, TimestampsToReturn, constructEventFilter } from 'node-opcua';
import pino from 'pino';
import { insertAlarm, insertSignal, insertStatus } from './db.js';
import { connect } from './opcua.js';
import { decodeStructs, toColumns } from './values.js';

const CONDITION_TYPE = 'ns=0;i=2782';
const CONDITION_REFRESH = 'ns=0;i=3875';
const ALARMS_NODE = '179';
const MAX_BACKOFF_MS = 30000;

const logger = pino();
const nodes = JSON.parse(readFileSync(new URL('../nodes.json', import.meta.url)));
const reportedUnavailable = new Set();
let attempt = 0;
let lastState = null;

function logDbError(err) {
  logger.error({ err: err.message }, 'database write failed, data lost');
}

// Une ligne par changement d'état, pas une par tentative de reconnexion.
function recordState(state, detail) {
  if (state === lastState) return;
  lastState = state;
  insertStatus(state, detail).catch(logDbError);
}

function reportUnavailable(nodeId, status) {
  if (reportedUnavailable.has(nodeId)) return;
  reportedUnavailable.add(nodeId);
  logger.warn({ nodeId, status }, 'node unavailable');
}

async function subscribeSignals(session, subscription, nsIndex) {
  const group = await subscription.monitorItems(
    nodes.map(({ nodeId }) => ({ nodeId: `ns=${nsIndex};s=${nodeId}`, attributeId: AttributeIds.Value })),
    { samplingInterval: 500, queueSize: 100, discardOldest: true },
    TimestampsToReturn.Both,
  );
  group.monitoredItems.forEach((item, i) => {
    if (!item.statusCode.isGood()) reportUnavailable(nodes[i].nodeId, item.statusCode.name);
  });
  group.on('changed', async (_item, dataValue, index) => {
    const receivedAt = new Date();
    await decodeStructs(session, [dataValue]).catch((err) => logger.warn({ err: err.message }, 'struct not decoded'));
    await insertSignal({
      time: receivedAt,
      nodeId: nodes[index].nodeId,
      name: nodes[index].name,
      ...toColumns(dataValue.value?.value),
      statusCode: dataValue.statusCode.value,
      sourceTs: dataValue.sourceTimestamp ?? null,
      serverTs: dataValue.serverTimestamp ?? null,
    }).catch(logDbError);
  });
}

async function subscribeAlarms(subscription, nsIndex) {
  const fields = [
    'Time', 'EventType', 'ConditionId', 'ConditionName', 'SourceName', 'Message', 'Severity',
    'ActiveState.Id', 'Retain', `${nsIndex}:AlarmIdentifier`, `${nsIndex}:AuxParameters`,
  ];
  const item = await subscription.monitor(
    { nodeId: `ns=${nsIndex};s=${ALARMS_NODE}`, attributeId: AttributeIds.EventNotifier },
    { samplingInterval: 0, queueSize: 1000, discardOldest: false, filter: constructEventFilter(fields) },
    TimestampsToReturn.Both,
  );
  if (!item.statusCode.isGood()) reportUnavailable(ALARMS_NODE, item.statusCode.name);
  item.on('changed', (variants) => {
    const alarm = Object.fromEntries(fields.map((field, i) => [field.replace(/^\d+:/, ''), variants[i].value]));
    insertAlarm({
      time: new Date(),
      sourceTs: alarm.Time ?? null,
      conditionId: alarm.ConditionId?.toString() ?? null,
      alarmIdentifier: alarm.AlarmIdentifier ?? null,
      sourceName: alarm.SourceName ?? null,
      message: alarm.Message?.text ?? null,
      severity: alarm.Severity ?? null,
      active: alarm['ActiveState.Id'] ?? null,
      retain: alarm.Retain ?? null,
      raw: JSON.stringify(alarm),
    }).catch(logDbError);
  });
}

async function conditionRefresh(session, subscription) {
  try {
    const { statusCode } = await session.call({
      objectId: CONDITION_TYPE,
      methodId: CONDITION_REFRESH,
      inputArguments: [{ dataType: DataType.UInt32, value: subscription.subscriptionId }],
    });
    logger.info({ status: statusCode.name }, 'ConditionRefresh');
  } catch (err) {
    logger.info({ err: err.message }, 'ConditionRefresh not supported');
  }
}

// Se termine dès que la connexion ou l'abonnement est perdu.
function waitForLoss(client, session, subscription) {
  return new Promise((resolve) => {
    client.once('connection_lost', () => resolve('connection_lost'));
    client.once('close', () => resolve('connection_closed'));
    session.once('session_closed', () => resolve('session_closed'));
    session.once('keepalive_failure', () => resolve('keepalive_failure'));
    subscription.once('terminated', () => resolve('subscription_terminated'));
  });
}

async function collect() {
  const { client, session, nsIndex } = await connect();
  try {
    const subscription = await session.createSubscription2({
      requestedPublishingInterval: 1000,
      requestedLifetimeCount: 60,
      requestedMaxKeepAliveCount: 10,
      publishingEnabled: true,
    });
    const lost = waitForLoss(client, session, subscription);
    await subscribeSignals(session, subscription, nsIndex);
    await subscribeAlarms(subscription, nsIndex);
    await conditionRefresh(session, subscription);
    attempt = 0;
    logger.info('connected');
    recordState('connected', null);
    return await lost;
  } finally {
    // Sur une coupure, la déconnexion peut ne jamais répondre : on ne l'attend pas.
    client.disconnect().catch(() => {});
  }
}

async function main() {
  while (true) {
    let reason;
    try {
      logger.info('connecting');
      reason = await collect();
    } catch (err) {
      reason = err.message;
    }
    const delay = Math.min(1000 * 2 ** attempt, MAX_BACKOFF_MS);
    attempt += 1;
    logger.warn({ reason, retryInMs: delay }, 'disconnected');
    recordState('disconnected', reason);
    await new Promise((resolve) => { setTimeout(resolve, delay); });
  }
}

process.on('SIGTERM', () => process.exit(0));
main();
