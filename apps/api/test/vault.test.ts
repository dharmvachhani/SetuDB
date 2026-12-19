import { expect, it } from 'vitest';
import { vault } from '../src/modules/connections/vault.ts';
it('binds each encrypted record to its workspace, purpose and key', () => {
  const box = vault('ab'.repeat(32));
  const content = { password: 'fixture-only' };
  const data = box.seal('a:config', content);
  expect(box.open('a:config', data)).toEqual(content);
  expect(data).not.toBe(box.seal('a:config', content));
  expect(() => box.open('b:config', data)).toThrow();
  expect(() => box.open('a:config', data.slice(0, -6) + 'AAAAAA')).toThrow();
  expect(() => vault('cd'.repeat(32)).open('a:config', data)).toThrow();
  expect(() => vault('short')).toThrow();
});
