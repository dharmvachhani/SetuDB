import type { Adapter, Job } from './contract.ts';
import { mysql } from './mysql.ts';
import { postgres } from './postgres.ts';
import { sqlite } from './sqlite.ts';
const adapters: Record<Job['target']['engine'], Adapter> = { mysql, postgres, sqlite };
async function run(job: Job) {
  const session = await adapters[job.target.engine].open(job.target, job.limits);
  try {
    process.send?.({ event: 'connected' });
    await session.execute('SELECT 1');
    const catalog = job.operation === 'sync' ? await session.discover() : null;
    if (JSON.stringify(catalog).length > 4_000_000) throw new Error();
    process.send?.({ event: 'done', catalog });
  } finally {
    await session.close();
  }
}
process.once('message', (job: Job) => {
  void run(job).then(
    () => process.disconnect(),
    () => process.exit(1),
  );
});
