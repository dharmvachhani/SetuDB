import { randomUUID } from 'node:crypto';
import type { Catalog, Row } from '../../adapters/database/contract.ts';

export interface Change {
  kind: 'table' | 'column';
  name: string[];
  change: 'added' | 'removed' | 'modified';
}
export type Snapshot = Catalog & { schemaId: string; changes: Change[] };

function inventory(catalog: Catalog) {
  const entries = new Map<string, string[]>();
  const add = (name: unknown[], type: string, row: Row) => {
    const key = JSON.stringify(name);
    const parts = entries.get(key) ?? [];
    parts.push(JSON.stringify([type, Object.entries(row).sort(([a], [b]) => a.localeCompare(b))]));
    entries.set(key, parts);
  };
  for (const row of catalog.tables) add([row.namespace, row.table_name], 'table', row);
  for (const row of catalog.columns)
    add([row.namespace, row.table_name, row.column_name], 'column', row);
  for (const [type, rows] of [
    ['index', catalog.indexes],
    ['relationship', catalog.relationships],
  ] as const) {
    for (const row of rows) add([row.namespace, row.table_name], type, row);
  }
  return new Map(Array.from(entries, ([key, parts]) => [key, JSON.stringify(parts.sort())]));
}

export function nextSnapshot(previous: Snapshot | null, catalog: Catalog): Snapshot {
  // Phase 02 catalogs have no schema ID or complete index inventory. Rebaseline on first sync.
  const before = previous?.schemaId ? inventory(previous) : new Map<string, string>();
  const after = inventory(catalog);
  const changes: Change[] = [];
  for (const key of [...new Set([...before.keys(), ...after.keys()])].sort()) {
    if (before.get(key) === after.get(key)) continue;
    const name: string[] = JSON.parse(key);
    changes.push({
      name,
      kind: name.length === 2 ? 'table' : 'column',
      change: before.has(key) ? (after.has(key) ? 'modified' : 'removed') : 'added',
    });
  }
  const namespaces = (rows: Row[]) => JSON.stringify(rows.map((r) => r.namespace).sort());
  if (
    previous?.schemaId &&
    !changes.length &&
    previous.database === catalog.database &&
    namespaces(previous.schemas) === namespaces(catalog.schemas)
  )
    return previous;
  return { ...catalog, schemaId: randomUUID(), changes };
}
