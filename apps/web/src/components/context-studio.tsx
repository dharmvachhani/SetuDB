'use client';
import { useState } from 'react';
type Version = {
  fields: string[];
  version: number;
  latestVersion: number;
  schemaId: string;
  status: string;
  document: Record<string, string>;
};
export default function ContextStudio({ base, expired }: { base: string; expired: () => void }) {
  const [version, set] = useState<Version | null>(null);
  const [notice, say] = useState('');
  const [busy, wait] = useState(false);
  async function request(path = '', status?: 'draft' | 'approved') {
    wait(true);
    try {
      const response = await fetch(base + '/context' + path, {
        method: status ? 'POST' : 'GET',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body:
          status && version
            ? JSON.stringify({
                expectedVersion: version.latestVersion,
                schemaId: version.schemaId,
                status,
                document: version.document,
              })
            : undefined,
      });
      if (response.status === 401) {
        expired();
        return;
      }
      if (!response.ok)
        throw new Error(
          response.status === 409
            ? 'Context changed. Reload the latest version and review it.'
            : 'Context request failed. Check access and field lengths.',
        );
      set(await response.json());
      say(status ? 'Version saved.' : '');
    } catch (e) {
      say(e instanceof Error ? e.message : 'Context request failed.');
    } finally {
      wait(false);
    }
  }
  if (!version)
    return (
      <>
        <button disabled={busy} onClick={() => void request()}>
          Open Context Studio
        </button>
        {notice && <p role="alert">{notice}</p>}
      </>
    );
  return (
    <section aria-label="Context Studio">
      <h3>Context Studio</h3>
      <p>
        Version {version.version} · {version.status.replace('_', ' ')}
      </p>
      <fieldset disabled={busy}>
        <legend>Business context</legend>
        {version.fields.map((key) => (
          <label key={key}>
            {key}
            <textarea
              value={version.document[key]}
              maxLength={16000}
              onChange={(e) =>
                set({ ...version, document: { ...version.document, [key]: e.target.value } })
              }
            />
          </label>
        ))}
        <button onClick={() => void request('', 'draft')}>Save draft</button>
        <button onClick={() => void request('', 'approved')}>Approve version</button>
        {version.version > 1 && (
          <button onClick={() => void request('/' + (version.version - 1))}>
            Previous version
          </button>
        )}
        <button onClick={() => void request()}>Reload latest</button>
        <button
          onClick={() => {
            set(null);
            say('');
          }}
        >
          Close studio
        </button>
      </fieldset>
      {notice && <p role="alert">{notice}</p>}
    </section>
  );
}
