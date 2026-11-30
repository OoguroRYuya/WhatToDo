import { WrongPinError, decryptNote, encryptNote, isEncryptedPayload } from '../crypto';

jest.mock('expo-crypto', () => ({
  getRandomBytes: (size: number) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const nodeCrypto = require('crypto') as { randomBytes: (n: number) => Uint8Array };
    return new Uint8Array(nodeCrypto.randomBytes(size));
  },
}));

describe('note encryption (AES-256-CBC + HMAC-SHA256)', () => {
  it('encrypts and decrypts a note with the matching PIN', async () => {
    const secret = 'Rahasia catatan harian #1';
    const pin = '2580';

    const payload = await encryptNote(secret, pin);
    expect(isEncryptedPayload(payload)).toBe(true);
    expect(payload).not.toContain(secret);

    const plain = await decryptNote(payload, pin);
    expect(plain).toBe(secret);
  });

  it('throws WrongPinError when decrypting with an incorrect PIN', async () => {
    const payload = await encryptNote('Top secret', '1234');
    await expect(decryptNote(payload, '9999')).rejects.toThrow(WrongPinError);
  });

  it('detects tampered ciphertext before decryption', async () => {
    const payload = await encryptNote('Original text', '1234');
    const parts = payload.split('$');
    // Flip a character in the ciphertext
    parts[4] = parts[4].slice(0, -1) + (parts[4].endsWith('A') ? 'B' : 'A');
    const tampered = parts.join('$');

    await expect(decryptNote(tampered, '1234')).rejects.toThrow(WrongPinError);
  });

  it('rejects malformed payload formats', async () => {
    expect(isEncryptedPayload('plain text')).toBe(false);
    await expect(decryptNote('invalid$payload', '1234')).rejects.toThrow();
  });
});

