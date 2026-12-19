import { isIP } from 'node:net';
import { lstatSync, realpathSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { z } from 'zod';
import { engine, limits, type Target } from '../../adapters/database/contract.ts';

const name = z.string().trim().min(1).max(100);
const clean = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^\x00-\x1f]+$/);
const port = z.int().min(1).max(65535);
const file = z.string().regex(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,119}\.(sqlite3?|db)$/i);
const host = z
  .string()
  .toLowerCase()
  .max(253)
  .regex(/^[a-z0-9][a-z0-9.-]*$/);
const network = z.strictObject({
  engine: z.enum(['mysql', 'postgres']),
  host,
  port,
  user: clean,
  password: z
    .string()
    .min(1)
    .max(2048)
    .regex(/^[^\0]+$/),
  database: clean,
  tls: z.boolean().default(true),
});
const source = z.union([network, z.strictObject({ engine: z.literal('sqlite'), file })]);
export const stored = z.strictObject({ name, limits, source });
export type Config = z.infer<typeof stored>;
const entry = z.strictObject({
  name,
  limits: limits.prefault({}),
  source: z.union([
    source,
    z.strictObject({ uri: z.string().max(4096), tls: z.boolean().optional() }),
  ]),
});
export function normalize(input: unknown): Config {
  const data = entry.parse(input);
  if (!('uri' in data.source)) return stored.parse(data);
  const { uri, tls } = data.source;
  if (uri.startsWith('sqlite:'))
    return stored.parse({ ...data, source: { engine: 'sqlite', file: uri.slice(7) } });
  const url = new URL(uri);
  if (url.search || url.hash || !['mysql:', 'postgresql:', 'postgres:'].includes(url.protocol))
    throw new Error();
  const mysql = url.protocol === 'mysql:';
  return stored.parse({
    ...data,
    source: {
      engine: mysql ? 'mysql' : 'postgres',
      host: url.hostname,
      port: Number(url.port || (mysql ? 3306 : 5432)),
      database: decodeURIComponent(url.pathname.slice(1)),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      tls: tls ?? true,
    },
  });
}
const rule = z.strictObject({
  engine: engine.exclude(['sqlite']),
  host,
  port,
  address: z.ipv4(),
  allowPlaintext: z.boolean().default(false),
});
export function destinations(env: NodeJS.ProcessEnv, metadata: string) {
  const rules = z.array(rule).parse(JSON.parse(env.CONNECTION_TARGETS ?? '[]'));
  const root = env.CONNECTION_SQLITE_DIR;
  return (source: Config['source']): Target => {
    if (source.engine === 'sqlite') {
      if (!root) throw new Error();
      const path = join(realpathSync(root), file.parse(source.file));
      const info = lstatSync(path);
      if (!info.isFile() || info.nlink !== 1 || realpathSync(path) !== path) throw new Error();
      if (metadata !== ':memory:') {
        const internal = statSync(resolve(metadata));
        if (info.dev === internal.dev && info.ino === internal.ino) throw new Error();
      }
      return { engine: 'sqlite', path };
    }
    const target = rules.find(
      (r) => r.engine === source.engine && r.host === source.host && r.port === source.port,
    );
    if (
      !target ||
      (!source.tls && !target.allowPlaintext) ||
      /^(0\.|169\.254\.|22[4-9]\.|23\d\.|24\d\.|25\d\.)/.test(target.address)
    )
      throw new Error();
    if (source.tls && source.engine === 'mysql' && isIP(source.host)) throw new Error();
    return { ...source, address: target.address };
  };
}
