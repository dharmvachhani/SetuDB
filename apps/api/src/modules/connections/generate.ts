import { z } from 'zod';
import type { Catalog } from '../../adapters/database/contract.ts';

export const sensitiveName = (name: unknown) =>
  /email|phone|password|secret|token|ssn/i.test(String(name));
const path = z.array(z.string().min(1)).min(2).max(3);
export function generate(catalog: Catalog, rules: string) {
  const excluded = new Set(
    rules
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((line) => JSON.stringify(path.parse(JSON.parse(line)))),
  );
  const visible = (parts: string[]) =>
    !parts.some(sensitiveName) &&
    !excluded.has(JSON.stringify(parts)) &&
    !excluded.has(JSON.stringify(parts.slice(0, 2)));
  const key = (parts: string[]) => JSON.stringify(parts);
  const label = (parts: string[]) => parts.map((s) => JSON.stringify(s)).join('.');
  const describe = (name: string) => name.replace(/[_-]+/g, ' ').trim();
  const tables = new Set<string>();
  const columns = new Set<string>();
  const tableLines: string[] = [],
    columnLines: string[] = [],
    edges: string[] = [];
  for (const t of catalog.tables) {
    const parts = [String(t.namespace), String(t.table_name)];
    if (!visible(parts)) continue;
    tables.add(key(parts));
    tableLines.push(label(parts) + ' — ' + describe(parts[1]) + ' (' + String(t.kind) + ')');
  }
  for (const c of catalog.columns) {
    const table = [String(c.namespace), String(c.table_name)],
      parts = [...table, String(c.column_name)];
    if (!tables.has(key(table)) || !visible(parts)) continue;
    columns.add(key(parts));
    columnLines.push(label(parts) + ' — ' + describe(parts[2]));
  }
  for (const r of catalog.relationships) {
    const source = [String(r.namespace), String(r.table_name), String(r.column_name)],
      target = [String(r.target_namespace), String(r.target_table), String(r.target_column)];
    if (r.target_column != null && columns.has(key(source)) && columns.has(key(target)))
      edges.push(label(source) + ' → ' + label(target));
  }
  const lines = (rows: string[]) => z.string().max(16000).parse(rows.sort().join('\n'));
  return {
    'Table descriptions': lines(tableLines),
    'Column descriptions': lines(columnLines),
    Relationships: lines(edges),
  };
}
