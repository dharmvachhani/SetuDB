import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { parseEnvironment } from '../src/config/env.ts';

describe('backend environment', () => {
  it('defaults to loopback and excludes unrelated secrets', () => {
    const config = parseEnvironment({ DATABASE_PASSWORD: 'private-marker' });
    expect(config).toEqual({
      mode: 'development',
      databasePath: 'data/setudb.sqlite',
      host: '127.0.0.1',
      port: 4000,
    });
    expect(Object.isFrozen(config)).toBe(true);
  });
  it.each(['1', '4000', '65535'])('accepts port %s', (port) => {
    expect(parseEnvironment({ PORT: port }).port).toBe(Number(port));
  });
  it.each(['', ' ', '0', '65536', '-1', '1.5', '4e3', '0xFA0', 'Infinity', 'secret-marker'])(
    'rejects invalid port %j without exposing it',
    (port) => {
      expect(() => parseEnvironment({ PORT: port })).toThrow(
        'Invalid environment configuration: PORT',
      );
    },
  );
  it.each(['127.0.0.1', '::1', '0.0.0.0', 'localhost'])(
    'accepts explicit listen address %s',
    (host) => {
      expect(parseEnvironment({ HOST: host }).host).toBe(host);
    },
  );
  it.each(['', 'https://localhost', 'host/secret', 'localhost:4000'])(
    'rejects invalid host %j',
    (host) => {
      expect(() => parseEnvironment({ HOST: host })).toThrow(
        'Invalid environment configuration: HOST',
      );
    },
  );
  it('validates mode and redacts all invalid values', () => {
    expect(() =>
      parseEnvironment({ NODE_ENV: 'secret-marker', HOST: 'secret-marker', PORT: 'secret-marker' }),
    ).toThrow('Invalid environment configuration: HOST, NODE_ENV, PORT');
  });
  it('exits before listening for invalid configuration without leaking inputs', () => {
    const result = spawnSync(process.execPath, ['src/index.ts'], {
      cwd: process.cwd(),
      env: { ...process.env, PORT: 'private-marker' },
      encoding: 'utf8',
      timeout: 5000,
    });
    expect(result.error).toBeUndefined();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Invalid environment configuration: PORT');
    expect(result.stderr).not.toContain('private-marker');
  });
});

it.each(['', 'file:metadata.db', ' data/db ', 'bad\0path'])(
  'rejects invalid metadata path %j',
  (value) => {
    expect(() => parseEnvironment({ DATABASE_PATH: value })).toThrow(
      'Invalid environment configuration: DATABASE_PATH',
    );
  },
);
