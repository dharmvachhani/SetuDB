import { fork } from 'node:child_process';
import { z } from 'zod';
export const engine = z.enum(['mysql', 'postgres', 'sqlite']);
export const limits = z.strictObject({
  connectMs: z.number().int().min(500).max(30000).default(5000),
  queryMs: z.number().int().min(500).max(60000).default(10000),
  maxConnections: z.number().int().min(1).max(10).default(2),
  maxRows: z.number().int().min(1).max(5000).default(500),
});
export type Limits = z.infer<typeof limits>;
export type Target =
  | {
      engine: 'mysql' | 'postgres';
      host: string;
      address: string;
      port: number;
      database: string;
      user: string;
      password: string;
      tls: boolean;
    }
  | { engine: 'sqlite'; path: string };
export type Operation = 'test' | 'sync';
export type Row = Record<string, unknown>;
export type Catalog = {
  database: string;
  schemas: Row[];
  tables: Row[];
  columns: Row[];
  relationships: Row[];
  indexes: Row[];
};
export interface ReadSession {
  execute(sql: string): Promise<Row[]>;
  discover(): Promise<Catalog>;
  close(): Promise<void>;
}
export interface Adapter {
  capabilities: { tls: boolean; cancellation: 'process'; readOnly: true };
  open(target: Target, limits: Limits): Promise<ReadSession>;
}
export type Job = { target: Target; limits: Limits; operation: Operation };
export function bounded(rows: Row[], max: number) {
  if (rows.length > max) throw new Error('Catalog exceeds limit');
  return rows;
}
// One physical lease per job. Discard the process on release, timeout or revocation.
export class ConnectionPool {
  private active = new Map<string, Set<AbortController>>();
  cancel(id: string) {
    for (const controller of this.active.get(id) ?? []) controller.abort();
  }
  close() {
    for (const id of this.active.keys()) this.cancel(id);
  }
  async run(id: string, job: Job): Promise<Catalog | null> {
    const leases = this.active.get(id) ?? new Set<AbortController>();
    if (
      leases.size >= job.limits.maxConnections ||
      Array.from(this.active.values()).reduce((n, s) => n + s.size, 0) >= 16
    )
      throw new Error('Busy');
    const lease = new AbortController();
    leases.add(lease);
    this.active.set(id, leases);
    try {
      return await new Promise<Catalog | null>((resolve, reject) => {
        const extension = import.meta.url.endsWith('.ts') ? 'ts' : 'js';
        const child = fork(new URL('./worker.' + extension, import.meta.url), [], {
          stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
          env: {},
          execArgv: [],
        });
        let result: Catalog | null | undefined;
        const stop = () => {
          child.kill('SIGKILL');
        };
        let timer = setTimeout(stop, job.limits.connectMs + 2000);
        lease.signal.addEventListener('abort', stop);
        child.on('error', stop);
        child.on('message', (msg: { event: string; catalog?: Catalog | null }) => {
          if (msg.event === 'connected') {
            clearTimeout(timer);
            timer = setTimeout(stop, job.limits.queryMs);
          }
          if (msg.event === 'done') result = msg.catalog;
        });
        child.once('close', (code) => {
          clearTimeout(timer);
          if (code === 0 && result !== undefined && !lease.signal.aborted) resolve(result);
          else reject(new Error('Operation failed'));
        });
        child.send(job);
      });
    } finally {
      leases.delete(lease);
      if (!leases.size) this.active.delete(id);
    }
  }
}
