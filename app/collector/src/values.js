// Décodage des structs TRUMPF via les DataTypeDefinitions du serveur.
import { promoteOpaqueStructure } from 'node-opcua';

const isOpaque = (value) => value?.constructor?.name === 'OpaqueStructure';

export async function decodeStructs(session, dataValues) {
  const opaque = dataValues.filter(({ value }) => (
    Array.isArray(value?.value) ? value.value.some(isOpaque) : isOpaque(value?.value)
  ));
  if (opaque.length) await promoteOpaqueStructure(session, opaque);
}

// Une seule colonne remplie selon le type de la valeur, null si le nœud n'a pas de valeur.
export function toColumns(value) {
  const columns = { valueBool: null, valueNum: null, valueText: null, valueJson: null };
  if (value === null || value === undefined) return columns;
  if (typeof value === 'boolean') columns.valueBool = value;
  else if (typeof value === 'number') columns.valueNum = value;
  else if (typeof value === 'string') columns.valueText = value;
  else if (value instanceof Date) columns.valueText = value.toISOString();
  else columns.valueJson = JSON.stringify(value);
  return columns;
}
