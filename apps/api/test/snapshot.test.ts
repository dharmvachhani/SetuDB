import { expect, it } from 'vitest';
import { nextSnapshot, type Snapshot } from '../src/modules/connections/snapshot.ts';
import type { Catalog } from '../src/adapters/database/contract.ts';

it('rebaselines legacy catalogs and detects a type change on a qualified column', () => {
  const table = { namespace: 'private', table_name: 'orders' };
  const catalog: Catalog = {
    database: 'sales',
    schemas: [{ namespace: 'private' }],
    tables: [table],
    columns: [{ ...table, column_name: 'total', data_type: 'integer' }],
    indexes: [],
    relationships: [],
  };
  const legacy = { tables: [table], columns: [], relationships: [] } as unknown as Snapshot;
  const first = nextSnapshot(legacy, catalog);
  expect(first.changes).toHaveLength(2);
  const changed = nextSnapshot(first, {
    ...catalog,
    columns: [{ ...catalog.columns[0], data_type: 'numeric' }],
  });
  expect(changed.changes).toEqual([
    { name: ['private', 'orders', 'total'], kind: 'column', change: 'modified' },
  ]);
  expect(nextSnapshot(changed, changed).schemaId).toBe(changed.schemaId);
});
