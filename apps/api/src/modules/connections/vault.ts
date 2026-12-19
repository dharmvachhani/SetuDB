import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
export function vault(hex: string) {
  if (!/^[a-f0-9]{64}$/i.test(hex)) throw new Error('Invalid CONNECTION_KEY');
  const key = Buffer.from(hex, 'hex');
  return {
    seal(scope: string, value: unknown) {
      const nonce = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, nonce);
      cipher.setAAD(Buffer.from(scope));
      const data = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
      return Buffer.concat([nonce, cipher.getAuthTag(), data]).toString('base64');
    },
    open(scope: string, encoded: string): unknown {
      const data = Buffer.from(encoded, 'base64');
      const cipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12), {
        authTagLength: 16,
      });
      cipher.setAAD(Buffer.from(scope));
      cipher.setAuthTag(data.subarray(12, 28));
      return JSON.parse(
        Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString('utf8'),
      );
    },
  };
}
