// Explore l'espace d'adresses OPC UA et l'exporte en CSV et JSON dans tools/output/.
// Lecture seule. Le gros objet standard Server (ns=0;i=2253) est ignoré.
//
//   docker compose run --rm browse
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AttributeIds, BrowseDirection, NodeClass } from 'node-opcua';
import { connect } from '../collector/src/opcua.js';
import { decodeStructs } from '../collector/src/values.js';

const OBJECTS_FOLDER = 'ns=0;i=85';
const SERVER_OBJECT = 'ns=0;i=2253';
const READ_CHUNK = 100;
const COLUMNS = ['nodeId', 'namespace', 'path', 'nodeClass', 'type', 'value', 'status'];
const OUTPUT_DIR = join(import.meta.dirname, 'output');

async function browseChildren(session, nodeId) {
  let result = await session.browse({
    nodeId,
    browseDirection: BrowseDirection.Forward,
    referenceTypeId: 'HierarchicalReferences',
    includeSubtypes: true,
    resultMask: 63,
  });
  const references = [...(result.references ?? [])];
  while (result.continuationPoint?.length) {
    [result] = await session.browseNext([result.continuationPoint], false);
    references.push(...(result.references ?? []));
  }
  return references;
}

async function browseAll(session, namespaces) {
  const nodes = [];
  const seen = new Set([SERVER_OBJECT]);
  const queue = [{ nodeId: OBJECTS_FOLDER, path: '' }];
  while (queue.length) {
    const parent = queue.shift();
    for (const reference of await browseChildren(session, parent.nodeId)) {
      const nodeId = reference.nodeId.toString();
      if (seen.has(nodeId)) continue;
      seen.add(nodeId);
      const node = {
        nodeId,
        namespace: namespaces[reference.nodeId.namespace],
        path: `${parent.path}/${reference.browseName.name}`,
        nodeClass: NodeClass[reference.nodeClass],
      };
      nodes.push(node);
      queue.push(node);
    }
  }
  return nodes;
}

async function read(session, nodeIds, attributeId) {
  const results = [];
  for (let i = 0; i < nodeIds.length; i += READ_CHUNK) {
    const chunk = nodeIds.slice(i, i + READ_CHUNK);
    results.push(...await session.read(chunk.map((nodeId) => ({ nodeId, attributeId }))));
  }
  return results;
}

async function addValues(session, nodes) {
  const variables = nodes.filter((node) => node.nodeClass === 'Variable');
  const ids = variables.map((node) => node.nodeId);
  const values = await read(session, ids, AttributeIds.Value);
  const dataTypes = await read(session, ids, AttributeIds.DataType);
  await decodeStructs(session, values);

  const typeIds = dataTypes.map((dataType) => dataType.value?.value?.toString());
  const typeNames = await read(session, typeIds, AttributeIds.BrowseName);
  variables.forEach((node, i) => {
    node.type = typeNames[i].value?.value?.name ?? '';
    node.value = values[i].value?.value ?? null;
    node.status = values[i].statusCode.name;
  });
}

function toCsvCell(value) {
  if (value === undefined || value === null) return '';
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return /[";\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function writeExports(nodes) {
  const lines = nodes.map((node) => COLUMNS.map((column) => toCsvCell(node[column])).join(';'));
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  mkdirSync(OUTPUT_DIR, { recursive: true });
  // Le BOM permet à Excel de lire correctement les accents.
  writeFileSync(join(OUTPUT_DIR, `browse-${stamp}.csv`), `﻿${[COLUMNS.join(';'), ...lines].join('\n')}\n`);
  writeFileSync(join(OUTPUT_DIR, `browse-${stamp}.json`), JSON.stringify(nodes, null, 2));
  console.log(`${nodes.length} nodes exported to tools/output/browse-${stamp}.csv and .json`);
}

async function main() {
  const { client, session, namespaces } = await connect();
  try {
    const nodes = await browseAll(session, namespaces);
    await addValues(session, nodes);
    writeExports(nodes);
    await session.close();
  } finally {
    await client.disconnect();
  }
}

main().catch((err) => {
  console.error(`ERROR: ${err.message}`);
  process.exitCode = 1;
});
