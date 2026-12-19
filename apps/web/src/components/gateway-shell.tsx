'use client';
import Connections from './connections';
import Link from 'next/link';
import { useEffect, useState } from 'react';
type View = 'Overview' | 'Workspaces' | 'Connections' | 'Settings';
type Workspace = { id: string; name: string; role: string };
export default function GatewayShell({ onSessionExpired }: { onSessionExpired: () => void }) {
  const [view, setView] = useState<View>('Overview');
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('Not checked');
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [message, setMessage] = useState('');
  useEffect(() => {
    try {
      const saved = localStorage.getItem('setudb-theme');
      if (saved === 'light' || saved === 'dark') {
        document.documentElement.dataset.theme = saved;
      }
    } catch {}
  }, []);
  async function checkStatus() {
    setStatus('Checking…');
    try {
      const r = await fetch('/api/ready', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
      const data = await r.json();
      setStatus(r.ok && data.status === 'ready' ? 'Ready' : 'Unavailable');
    } catch {
      setStatus('Unavailable');
    }
  }
  async function loadWorkspaces() {
    setMessage('Loading…');
    try {
      const r = await fetch('/api/v1/workspaces', {
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      });
      if (r.status === 401) {
        setMessage('Your session expired. Please sign in again.');
        onSessionExpired();
        setWorkspaces([]);
        return;
      }
      if (!r.ok) throw new Error();
      const data = await r.json();
      if (
        !Array.isArray(data) ||
        !data.every(
          (w) =>
            typeof w.id === 'string' && typeof w.name === 'string' && typeof w.role === 'string',
        )
      )
        throw new Error();
      setWorkspaces(data);
      setMessage(data.length ? '' : 'No workspaces yet. Create your first workspace below.');
    } catch {
      setWorkspaces([]);
      setMessage('Could not load workspaces. Check the backend connection and try again.');
    }
  }
  async function addWorkspace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = new FormData(form).get('workspaceName');
    setMessage('Creating…');
    try {
      const response = await fetch('/api/v1/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) {
        setMessage(
          response.status === 403
            ? 'Only the instance owner can create a workspace.'
            : 'Could not create workspace. Check the name and retry.',
        );
        return;
      }
      form.reset();
      await loadWorkspaces();
    } catch {
      setMessage('Cannot reach the backend. Please retry.');
    }
  }
  function navigate(next: View) {
    setView(next);
    setOpen(false);
    if (next === 'Workspaces' || next === 'Connections') void loadWorkspaces();
  }
  function chooseTheme(value: string) {
    document.documentElement.dataset.theme = value;
    try {
      localStorage.setItem('setudb-theme', value);
    } catch {}
  }
  return (
    <div className="shell">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <aside className={open ? 'sidebar expanded' : 'sidebar'}>
        <Link href="/" className="brand">
          <span className="mark">S</span> SetuDB <small>ALPHA</small>
        </Link>
        <p className="sidebar-label">YOUR GATEWAY</p>
        <nav aria-label="Main navigation">
          {(['Overview', 'Workspaces', 'Connections', 'Settings'] as View[]).map((item) => (
            <button
              key={item}
              aria-current={view === item ? 'page' : undefined}
              onClick={() => navigate(item)}
            >
              {item}
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <strong>
            Your database.
            <br />
            Your AI. Your rules.
          </strong>
          <p>Self-hosted · Open source</p>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button
            className="menu"
            aria-expanded={open}
            aria-label="Toggle navigation"
            onClick={() => setOpen(!open)}
          >
            Menu
          </button>
          <span>Gateway / {view}</span>
          <span className="preview">Development preview</span>
        </header>
        <main id="content" tabIndex={-1}>
          <p className="eyebrow">SETUDB CONSOLE</p>
          <h1>{view}</h1>
          {view === 'Overview' && (
            <>
              <p className="intro">A controlled path between your data and AI.</p>
              <section className="status-row" aria-labelledby="health-title">
                <div>
                  <h2 id="health-title">Backend readiness</h2>
                  <p>Checks metadata storage. This does not certify gateway security.</p>
                </div>
                <div className="status-actions">
                  <span role="status">{status}</span>
                  <button onClick={() => void checkStatus()} disabled={status === 'Checking…'}>
                    Check connection
                  </button>
                </div>
              </section>
              <section className="getting-started">
                <p className="eyebrow">FOUNDATION</p>
                <h2>Start with your workspace</h2>
                <p>
                  Owner setup, sessions and workspace authorization are available in the backend.
                  Configure your instance, then review the workspaces you can access.
                </p>
                <button className="primary" onClick={() => navigate('Workspaces')}>
                  View workspaces →
                </button>
              </section>
              <section className="roadmap">
                <h2>Connect a database</h2>
                <p>
                  Test read-only access and sync schema metadata for MySQL, PostgreSQL or SQLite.
                </p>
                <button onClick={() => navigate('Connections')}>Manage connections</button>
              </section>
            </>
          )}
          {view === 'Workspaces' && (
            <>
              <p className="intro">Only workspaces your account can access appear here.</p>
              <button onClick={() => void loadWorkspaces()} disabled={message === 'Loading…'}>
                Refresh workspaces
              </button>
              <form className="workspace-form" onSubmit={(event) => void addWorkspace(event)}>
                <label htmlFor="workspaceName">Workspace name</label>
                <input id="workspaceName" name="workspaceName" maxLength={100} required />
                <button disabled={message === 'Creating…'}>Create workspace</button>
              </form>
              <p role="status">{message}</p>
              <ul className="workspace-list">
                {workspaces.map((w) => (
                  <li key={w.id}>
                    <strong>{w.name}</strong>
                    <span>{w.role}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {view === 'Connections' && (
            <Connections
              workspaces={workspaces.filter((w) => ['owner', 'admin'].includes(w.role))}
              message={message}
              expired={onSessionExpired}
            />
          )}
          {view === 'Settings' && (
            <>
              <p className="intro">Preferences for this browser.</p>
              <section className="settings">
                <h2>Appearance</h2>
                <p>Your choice stays on this device. No account settings are changed.</p>
                <label htmlFor="theme">Color theme</label>
                <select
                  id="theme"
                  defaultValue="dark"
                  ref={(element) => {
                    if (element) element.value = document.documentElement.dataset.theme || 'dark';
                  }}

                  onChange={(e) => chooseTheme(e.target.value)}
                >
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                </select>
              </section>
            </>
          )}
          <footer>SetuDB · Your database. Your AI. Your rules.</footer>
        </main>
      </div>
    </div>
  );
}
