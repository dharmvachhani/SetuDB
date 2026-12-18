'use client';
import { useEffect, useState } from 'react';
import GatewayShell from './gateway-shell';
async function readAccess(): Promise<{ enabled: boolean; state: 'setup' | 'login' | 'ready' }> {
  const response = await fetch('/api/setup', {
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error();
  const setup = await response.json();
  if (typeof setup.initialized !== 'boolean' || typeof setup.setupEnabled !== 'boolean')
    throw new Error();
  if (!setup.initialized) return { enabled: setup.setupEnabled, state: 'setup' };
  const sessionResponse = await fetch('/api/auth/get-session', {
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  });
  if (!sessionResponse.ok) throw new Error();
  const session = await sessionResponse.json();
  return { enabled: false, state: session?.user ? 'ready' : 'login' };
}
export default function AccessGate() {
  const [state, setState] = useState<'loading' | 'setup' | 'login' | 'ready' | 'error'>('loading');
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function refresh() {
    try {
      const result = await readAccess();
      setEnabled(result.enabled);
      setState(result.state);
    } catch {
      setState('error');
    }
  }
  useEffect(() => {
    let active = true;
    void readAccess().then(
      (result) => {
        if (active) {
          setEnabled(result.enabled);
          setState(result.state);
        }
      },
      () => {
        if (active) setState('error');
      },
    );
    return () => {
      active = false;
    };
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError('');
    const setup = state === 'setup';
    const body = setup
      ? {
          name: data.get('name'),
          email: data.get('email'),
          password: data.get('password'),
          token: data.get('token'),
        }
      : { email: data.get('email'), password: data.get('password') };
    try {
      const response = await fetch(setup ? '/api/setup' : '/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        setError(
          response.status === 429
            ? 'Too many attempts. Wait a minute and try again.'
            : setup
              ? 'Setup was rejected. Check the token and account details, or reload if setup is already complete.'
              : 'Sign-in failed. Check your email and password.',
        );
        return;
      }
      form.reset();
      if (setup) {
        setState('login');
        setError('Owner created. Sign in to create your first workspace.');
      } else setState('ready');
    } catch {
      setError('Cannot reach the backend. Check the connection and try again.');
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/auth/sign-out', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (!r.ok) throw new Error();
      setState('login');
    } catch {
      setError('Sign-out failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  if (state === 'ready')
    return (
      <>
        <div className="account-bar">
          <span role="alert">{error}</span>
          <button disabled={busy} onClick={() => void logout()}>
            Sign out
          </button>
        </div>
        <GatewayShell onSessionExpired={() => setState('login')} />
      </>
    );
  return (
    <main className="access">
      <p className="eyebrow">SETUDB · YOUR DATABASE. YOUR AI. YOUR RULES.</p>
      {state === 'loading' ? (
        <p role="status">Checking your instance…</p>
      ) : state === 'error' ? (
        <>
          <h1>Backend unavailable</h1>
          <p>Check that your backend is running and API routing is configured.</p>
          <button onClick={() => void refresh()}>Retry connection</button>
        </>
      ) : (
        <>
          <h1>{state === 'setup' ? 'Set up your gateway' : 'Sign in to SetuDB'}</h1>
          {state === 'setup' && (
            <>
              <ol className="setup-steps">
                <li>Authorize setup with your operator token</li>
                <li>Create the initial owner</li>
                <li>Sign in and create a workspace</li>
              </ol>
              <p>
                The operator must configure a random BOOTSTRAP_TOKEN on the backend. This token is
                used only for first-owner setup.
              </p>
            </>
          )}
          {state === 'setup' && !enabled ? (
            <p role="status">
              Browser setup is disabled. Configure BOOTSTRAP_TOKEN and restart the backend, or use
              the local bootstrap command.
            </p>
          ) : (
            <form onSubmit={(event) => void submit(event)}>
              {state === 'setup' && (
                <>
                  <label htmlFor="token">Setup token</label>
                  <input
                    id="token"
                    name="token"
                    type="password"
                    autoComplete="off"
                    minLength={32}
                    maxLength={256}
                    required
                  />
                  <label htmlFor="name">Owner name</label>
                  <input id="name" name="name" autoComplete="name" maxLength={120} required />
                </>
              )}
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" autoComplete="username" required />
              <label htmlFor="password">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete={state === 'setup' ? 'new-password' : 'current-password'}
                minLength={state === 'setup' ? 12 : 1}
                maxLength={128}
                required
              />
              <button className="primary" disabled={busy}>
                {busy ? 'Please wait…' : state === 'setup' ? 'Create owner' : 'Sign in'}
              </button>
            </form>
          )}
          <p role="alert">{error}</p>
        </>
      )}
    </main>
  );
}
