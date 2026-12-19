'use client';
import { useState } from 'react';
type Row = Record<string, string | number | boolean | null>;
type Catalog = {
  database: string;
  schemas: Row[];
  tables: Row[];
  columns: Row[];
  indexes: Row[];
  relationships: Row[];
  changes: { kind: string; name: string[]; change: string }[];
};
export default function Explorer({ base, expired }: { base: string; expired: () => void }) {
  const [schema, show] = useState<Catalog | null>(null);
  const [search, filter] = useState('');
  const [expanded, expand] = useState<string | null>(null);
  const [notice, say] = useState('');
  async function load() {
    try {
      say('Loading schema…');
      const response = await fetch(base + '/schema', { cache: 'no-store' });
      if (response.status === 401) {
        expired();
        return;
      }
      if (!response.ok) throw new Error();
      show(await response.json());
      say('');
    } catch {
      say('Could not load schema. Check your access and synchronize the connection.');
    }
  }
  if (!schema)
    return (
      <>
        <button onClick={() => void load()}>Explore schema</button>
        {notice && <p role="alert">{notice}</p>}
      </>
    );
  const tables = schema.tables.filter((t) =>
    (t.namespace + '.' + t.table_name).toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <section aria-label="Schema explorer">
      <h3>Schema explorer</h3>
      <p>
        {schema.database} · {schema.schemas.map((s) => s.namespace).join(', ')} · Query access
        denied for all fields
      </p>
      <label>
        Search tables
        <input type="search" value={search} onChange={(e) => filter(e.target.value)} />
      </label>
      {!tables.length && <p>No matching tables.</p>}
      {tables.map((t) => {
        const belongs = (r: Row) => r.namespace === t.namespace && r.table_name === t.table_name;
        const key = JSON.stringify([t.namespace, t.table_name]);
        const open = key === expanded;
        const edges = open ? schema.relationships.filter(belongs) : [];
        return (
          <details key={key} open={open}>
            <summary
              onClick={(e) => {
                e.preventDefault();
                expand(open ? null : key);
              }}
            >
              {t.namespace}.{t.table_name}
            </summary>
            {open && (
              <>
                <p>
                  {t.kind} {t.comment && '· ' + t.comment}
                </p>
                <table>
                  <caption>Columns</caption>
                  <thead>
                    <tr>
                      {['Name', 'Type', 'Nullable', 'Keys', 'Description', 'Sensitivity'].map(
                        (h) => (
                          <th key={h}>{h}</th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {schema.columns.filter(belongs).map((c) => (
                      <tr key={String(c.column_name)}>
                        <th scope="row">{c.column_name}</th>
                        <td>{c.data_type}</td>
                        <td>{c.is_nullable ?? (c.required ? 'No' : 'Yes')}</td>
                        <td>
                          {c.pk ? 'Primary ' : ''}
                          {schema.indexes
                            .filter((i) => belongs(i) && i.column_name === c.column_name)
                            .map(
                              (i) =>
                                String(i.index_name) +
                                (i.pk || i.index_name === 'PRIMARY'
                                  ? ' (primary)'
                                  : i.is_unique
                                    ? ' (unique)'
                                    : ''),
                            )
                            .join(', ')}
                        </td>
                        <td>{c.comment || '—'}</td>
                        <td>{c.sensitiveHint ? 'Potentially sensitive' : 'Unclassified'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {edges.length > 0 && (
                  <ul aria-label="Foreign key relationships">
                    {edges.map((r, i) => (
                      <li key={i}>
                        {t.table_name}.{r.column_name} → {r.target_namespace}.{r.target_table}.
                        {r.target_column ?? '(primary key)'}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </details>
        );
      })}
      <details>
        <summary>Latest schema changes ({schema.changes.length})</summary>
        <ul>
          {schema.changes.map((c) => (
            <li key={JSON.stringify(c.name)}>
              {c.change} {c.kind} · {c.name.join('.')}
            </li>
          ))}
        </ul>
      </details>
      <button onClick={() => show(null)}>Close explorer</button>
    </section>
  );
}
