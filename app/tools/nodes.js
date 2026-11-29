// Génère tools/output/nodes.json à partir d'un export JSON de browse.js :
// toutes les variables du namespace TRUMPF, dans l'ordre de l'export.
//
//   docker compose run --rm browse node tools/nodes.js browse-<date>.json
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const TRUMPF_NAMESPACE = 'http://trumpf.com/TRUMPF-Interfaces/';
const OUTPUT_DIR = join(import.meta.dirname, 'output');

const exportFile = process.argv[2];
if (!exportFile) {
  console.error('usage: node tools/nodes.js browse-<date>.json');
  process.exit(1);
}

const nodes = JSON.parse(readFileSync(join(OUTPUT_DIR, exportFile), 'utf8'))
  .filter((node) => node.namespace === TRUMPF_NAMESPACE && node.nodeClass === 'Variable')
  .map((node) => ({
    // "ns=2;s=33" -> "33" : l'index de namespace est résolu par le collecteur.
    nodeId: node.nodeId.split(';s=')[1],
    // "/TruLaser (L99).X0000X0000/Machine/FeedrateOverride" -> "Machine/FeedrateOverride"
    name: node.path.split('/').slice(2).join('/'),
  }));

// Une ligne par nœud, comme collector/nodes.json.
const lines = nodes.map((node) => `  {"nodeId": ${JSON.stringify(node.nodeId)}, "name": ${JSON.stringify(node.name)}}`);
writeFileSync(join(OUTPUT_DIR, 'nodes.json'), `[\n${lines.join(',\n')}\n]\n`);
console.log(`${nodes.length} nodes written to tools/output/nodes.json`);
