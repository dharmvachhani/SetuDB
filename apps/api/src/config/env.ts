import { isIP } from 'node:net';
import { z } from 'zod';

const schema = z.object({
  DATABASE_PATH: z
    .string()
    .min(1)
    .refine(
      (value) => !value.includes('\0') && value.trim() === value && !value.startsWith('file:'),
    )
    .default('data/setudb.sqlite'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z
    .string()
    .refine((value) => value === 'localhost' || isIP(value) !== 0)
    .default('127.0.0.1'),
  PORT: z
    .string()
    .regex(/^[0-9]+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(65535))
    .default(4000),
});

/** Only explicitly supported settings enter the application configuration. */
export function parseEnvironment(environment: NodeJS.ProcessEnv) {
  const result = schema.safeParse(environment);
  if (!result.success) {
    const fields = [...new Set(result.error.issues.map((issue) => issue.path[0]))].sort();
    // Never include Zod's input values or the entire environment in diagnostics.
    throw new Error(`Invalid environment configuration: ${fields.join(', ')}`);
  }
  return Object.freeze({
    mode: result.data.NODE_ENV,
    databasePath: result.data.DATABASE_PATH,
    host: result.data.HOST,
    port: result.data.PORT,
  });
}
