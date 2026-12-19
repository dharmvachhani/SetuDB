import { expect, it } from 'vitest';
import { generate } from '../src/modules/connections/generate.ts';
import type { Catalog } from '../src/adapters/database/contract.ts';
const catalog: Catalog = {
  database: 'db',
  schemas: [],
  indexes: [],
  tables: ['orders', 'archive'].map((table_name) => ({
    namespace: 'main',
    table_name,
    kind: 'table',
    comment: 'secret-comment',
  })),
  columns: ['owner', 'email', 'order_id'].map((column_name) => ({
    namespace: 'main',
    table_name: 'orders',
    column_name,
  })),
  relationships: [
    {
      namespace: 'main',
      table_name: 'orders',
      column_name: 'order_id',
      target_namespace: 'main',
      target_table: 'orders',
      target_column: 'owner',
    },
  ],
};
it('filters qualified identifiers before describing both ends of a relationship', () => {
  expect(generate(catalog, '').Relationships).toContain('→');
  const rules = '["main","orders","owner"]\n["main","archive"]';
  const result = generate(catalog, rules);
  expect(result.Relationships).toBe('');
  expect(JSON.stringify(result)).not.toMatch(/owner|archive|email|secret-comment/);
  expect(result['Column descriptions']).toContain('order id');
  expect(generate({ ...catalog, columns: [...catalog.columns].reverse() }, rules)).toEqual(result);
  expect(() => generate(catalog, 'avoid customer data')).toThrow();
  expect(() =>
    generate(
      { ...catalog, columns: [{ ...catalog.columns[0], column_name: 'a'.repeat(16001) }] },
      '',
    ),
  ).toThrow();
});
