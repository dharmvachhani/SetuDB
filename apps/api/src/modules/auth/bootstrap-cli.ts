import { openMetadataDatabase } from '../../db/index.ts';
import { parseEnvironment } from '../../config/env.ts';
import { bootstrapOwner } from './bootstrap.ts';

// Input comes from stdin, never command-line arguments or logs.
async function main() {
  let data = '';
  for await (const chunk of process.stdin) {
    data += String(chunk);
    if (Buffer.byteLength(data) > 8192) throw new Error('Input too large');
  }
  const config = parseEnvironment(process.env);
  const store = openMetadataDatabase(config.databasePath);
  try {
    await bootstrapOwner(store, JSON.parse(data), process.env.BOOTSTRAP_TOKEN);
  } finally {
    store.close();
  }
  process.stdout.write('Owner initialized\n');
}
main().catch(() => {
  process.stderr.write('Owner bootstrap failed\n');
  process.exitCode = 1;
});
