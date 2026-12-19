'use client';
import ContextStudio from './context-studio';
import Explorer from './schema-explorer';
import { useEffect, useState } from 'react';
const defaults = { connectMs: 5000, queryMs: 10000, maxConnections: 2, maxRows: 500 };
type Connection = {
  id: string;
  name: string;
  engine: string;
  enabled: boolean;
  status: string;
  lastSuccess: number | null;
  syncedAt: number | null;
  limits: typeof defaults;
  tls: boolean | null;
};
type Props = {
  workspaces: { id: string; name: string; role: string }[];
  message: string;
  expired: () => void;
};
const fields = [
  ['connectMs', 'Connection timeout (ms)', 500, 30000],
  ['queryMs', 'Query timeout (ms)', 500, 60000],
  ['maxConnections', 'Maximum connections', 1, 10],
  ['maxRows', 'Maximum rows', 1, 5000],
] as const;
export default function Connections({ workspaces, message, expired }: Props) {
  const [selected, select] = useState('');
  const id = workspaces.find((w) => w.id === selected)?.id ?? workspaces[0]?.id;
  if (message === 'Loading…') return <p role="status">{message}</p>;
  if (!id) return <p>{message || 'You need an owner or admin role to manage connections.'}</p>;
  return (
    <>
      <label>
        Workspace
        <select value={id} onChange={(e) => select(e.target.value)}>
          {workspaces.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </label>
      <Manager
        owner={workspaces.find((w) => w.id === id)?.role === 'owner'}
        key={id}
        base={'/api/v1/workspaces/' + id + '/connections'}
        expired={expired}
      />
    </>
  );
}
function Manager({ base, expired, owner }: { owner: boolean; base: string; expired: () => void }) {
  const [rows, setRows] = useState<Connection[]>([]);
  const [notice, say] = useState('Loading connections…');
  const [busy, setBusy] = useState(true);
  const [edit, setEdit] = useState<Connection | 'new' | null>(null);
  const [mode, setMode] = useState('mysql');
  const [confirm, setConfirm] = useState('');
  const row = edit === 'new' ? null : edit;
  useEffect(() => {
    const controller = new AbortController();
    void fetch(base, { cache: 'no-store', signal: controller.signal })
      .then(async (r) => {
        if (r.status === 401) {
          expired();
          return;
        }
        if (!r.ok)
          throw new Error(
            r.status === 503
              ? 'Configure CONNECTION_KEY on the backend to enable connections.'
              : 'Could not load connections. Check your access and configuration.',
          );
        const items = await r.json();
        if (!controller.signal.aborted) {
          setRows(items);
          say('');
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) say(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [base, expired]);
  async function request(path: string, method: string, body?: unknown) {
    setBusy(true);
    say('Working…');
    try {
      const r = await fetch(base + path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(95000),
      });
      if (r.status === 401) {
        expired();
        return;
      }
      const data = await r.json();
      if (!r.ok) {
        say(
          data.error === 'key_required'
            ? 'Configure CONNECTION_KEY on the backend.'
            : data.error === 'operation_failed'
              ? 'Connection failed. Check permissions, TLS and limits.'
              : 'Request rejected. Check your access, destination allowlist and settings.',
        );
        if (data.error === 'operation_failed')
          setRows((prev) =>
            prev.map((item) =>
              path.startsWith('/' + item.id + '/') ? { ...item, status: 'failed' } : item,
            ),
          );
        return;
      }
      setRows((prev) =>
        method === 'DELETE'
          ? prev.filter((item) => path !== '/' + item.id)
          : [...prev.filter((item) => item.id !== data.id), data],
      );
      setEdit(null);
      setConfirm('');
      say(
        method === 'DELETE'
          ? 'Connection deleted.'
          : path.endsWith('/sync')
            ? 'Schema synchronized.'
            : path.endsWith('/test')
              ? 'Connection successful.'
              : 'Connection saved.',
      );
    } catch {
      say('The backend did not respond. Refresh before retrying.');
    } finally {
      setBusy(false);
    }
  }
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const tls = form.has('tls');
    const limits = Object.fromEntries(fields.map(([key]) => [key, Number(form.get(key))]));
    const source =
      mode === 'uri'
        ? { uri: form.get('uri'), tls }
        : mode === 'sqlite'
          ? { engine: mode, file: form.get('file') }
          : {
              engine: mode,
              host: form.get('host'),
              port: Number(form.get('port')),
              user: form.get('user'),
              password: form.get('password'),
              database: form.get('database'),
              tls,
            };
    void request(row ? '/' + row.id : '', row ? 'PUT' : 'POST', {
      name: form.get('name'),
      limits,
      ...(mode === 'keep' ? { tls } : { source }),
    });
  }
  return (
    <div className="connections">
      <p>Use dedicated read-only credentials. Sync reads schema metadata only.</p>
      {!edit && (
        <button
          className="primary"
          disabled={busy}
          onClick={() => {
            setMode('mysql');
            setEdit('new');
            say('');
          }}
        >
          Add connection
        </button>
      )}
      <p role="status">{notice}</p>
      {edit ? (
        <form onSubmit={save}>
          <fieldset disabled={busy}>
            <legend>{row ? 'Edit connection' : 'New connection'}</legend>
            <label>
              Connection name
              <input name="name" required maxLength={100} defaultValue={row?.name} />
            </label>
            <label>
              Connection method
              <select value={mode} onChange={(e) => setMode(e.target.value)}>
                {row && <option value="keep">Keep saved destination and credentials</option>}
                <option value="mysql">MySQL</option>
                <option value="postgres">PostgreSQL</option>
                <option value="sqlite">SQLite</option>
                <option value="uri">Connection string</option>
              </select>
            </label>
            {mode === 'uri' ? (
              <label>
                Connection string
                <input
                  name="uri"
                  type="password"
                  autoComplete="off"
                  required
                  placeholder="postgresql://… or sqlite:sample.db"
                />
              </label>
            ) : mode === 'sqlite' ? (
              <label>
                SQLite filename
                <input name="file" required placeholder="sample.db" />
              </label>
            ) : (
              mode !== 'keep' && (
                <div className="pair" key={mode}>
                  {['host', 'port', 'database', 'user', 'password'].map((key) => (
                    <label key={key}>
                      {key[0].toUpperCase() + key.slice(1)}
                      <input
                        name={key}
                        autoComplete="off"
                        required
                        type={key === 'password' ? 'password' : key === 'port' ? 'number' : 'text'}
                        defaultValue={key === 'port' ? (mode === 'mysql' ? 3306 : 5432) : undefined}
                      />
                    </label>
                  ))}
                </div>
              )
            )}
            {mode !== 'sqlite' && !(mode === 'keep' && row?.engine === 'sqlite') && (
              <label>
                <input type="checkbox" name="tls" defaultChecked={row?.tls ?? true} /> Verify TLS
                for network connections
              </label>
            )}
            <div className="pair">
              {fields.map(([key, title, min, max]) => (
                <label key={key}>
                  {title}
                  <input
                    name={key}
                    type="number"
                    required
                    min={min}
                    max={max}
                    defaultValue={(row?.limits ?? defaults)[key]}
                  />
                </label>
              ))}
            </div>
            <button className="primary">Save connection</button>{' '}
            <button type="button" onClick={() => setEdit(null)}>
              Cancel
            </button>
          </fieldset>
        </form>
      ) : (
        <>
          {!rows.length && !busy && !notice && <p>No connections in this workspace yet.</p>}
          {rows.map((c) => (
            <section key={c.id} className="getting-started">
              <h2>{c.name}</h2>
              <p>
                {c.engine} · {c.status} {c.tls === null ? '' : c.tls ? '· TLS' : '· Plaintext'}
              </p>
              <p>
                Last success — {c.lastSuccess ? new Date(c.lastSuccess).toLocaleString() : 'Never'}
                <br />
                Schema sync — {c.syncedAt ? new Date(c.syncedAt).toLocaleString() : 'Never'}
              </p>
              {c.enabled && c.syncedAt && (
                <Explorer key={c.syncedAt} base={base + '/' + c.id} expired={expired} />
              )}
              {owner && c.enabled && c.syncedAt && (
                <ContextStudio
                  key={'studio' + c.syncedAt}
                  base={base + '/' + c.id}
                  expired={expired}
                />
              )}
              <fieldset disabled={busy} className="actions">
                <button
                  disabled={!c.enabled}
                  onClick={() => void request('/' + c.id + '/test', 'POST')}
                >
                  Test
                </button>
                <button
                  disabled={!c.enabled}
                  onClick={() => void request('/' + c.id + '/sync', 'POST')}
                >
                  Sync schema
                </button>
                <button
                  onClick={() => {
                    setMode('keep');
                    setEdit(c);
                    say('');
                  }}
                >
                  Edit
                </button>
                <button onClick={() => void request('/' + c.id, 'PATCH', { enabled: !c.enabled })}>
                  {c.enabled ? 'Disable' : 'Enable'}
                </button>
                {confirm === c.id ? (
                  <>
                    <button onClick={() => void request('/' + c.id, 'DELETE')}>
                      Confirm deletion
                    </button>
                    <button onClick={() => setConfirm('')}>Cancel</button>
                  </>
                ) : (
                  <button onClick={() => setConfirm(c.id)}>Delete</button>
                )}
              </fieldset>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
