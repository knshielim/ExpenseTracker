import { describe, expect, it } from 'vitest';
import { hashPin, randomSalt, verifyPin } from './pin';

describe('pin', () => {
  it('hashes deterministically per salt and verifies', async () => {
    const salt = randomSalt();
    expect(salt).toHaveLength(32);
    const h = await hashPin('1234', salt);
    expect(h).toHaveLength(64);
    expect(await verifyPin('1234', salt, h)).toBe(true);
    expect(await verifyPin('4321', salt, h)).toBe(false);
    expect(await hashPin('1234', randomSalt())).not.toBe(h);
  });
});
