import {
  clearPin,
  hasPin,
  pinLockoutSeconds,
  recordPinFailure,
  recordPinSuccess,
  setPin,
  verifyPin,
} from '../pin';

const mockStore = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, val: string) => {
    mockStore.set(key, val);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockStore.delete(key);
  }),
}));

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  getRandomBytes: (size: number) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const nodeCrypto = require('crypto') as { randomBytes: (n: number) => Uint8Array };
    return new Uint8Array(nodeCrypto.randomBytes(size));
  },
  digestStringAsync: async (_algo: string, data: string) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const nodeCrypto = require('crypto') as {
      createHash: (a: string) => { update: (d: string) => { digest: (e: string) => string } };
    };
    return nodeCrypto.createHash('sha256').update(data).digest('hex');
  },
}));

describe('PIN verifier storage and verification', () => {
  beforeEach(() => {
    mockStore.clear();
    recordPinSuccess();
  });

  it('reports unset before a PIN is configured, then verifies and clears it', async () => {
    const uid = 'user-123';
    expect(await hasPin(uid)).toBe(false);
    expect(await verifyPin(uid, '1234')).toBe('unset');

    await setPin(uid, '1234');
    expect(await hasPin(uid)).toBe(true);
    expect(await verifyPin(uid, '1234')).toBe(true);
    expect(await verifyPin(uid, '9999')).toBe(false);

    await clearPin(uid);
    expect(await hasPin(uid)).toBe(false);
    expect(await verifyPin(uid, '1234')).toBe('unset');
  });

  it('locks out after 5 consecutive failures and resets on success', () => {
    expect(pinLockoutSeconds()).toBe(0);

    for (let i = 0; i < 4; i++) {
      recordPinFailure();
      expect(pinLockoutSeconds()).toBe(0);
    }

    // 5th failure triggers 30s lockout
    recordPinFailure();
    expect(pinLockoutSeconds()).toBeGreaterThan(0);
    expect(pinLockoutSeconds()).toBeLessThanOrEqual(30);

    // 6th failure doubles lockout to 60s
    recordPinFailure();
    expect(pinLockoutSeconds()).toBeGreaterThan(30);
    expect(pinLockoutSeconds()).toBeLessThanOrEqual(60);

    recordPinSuccess();
    expect(pinLockoutSeconds()).toBe(0);
  });
});

