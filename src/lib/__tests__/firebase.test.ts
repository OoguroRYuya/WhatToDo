import { authErrorMessage } from '../firebase';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('authErrorMessage', () => {
  it('maps known Firebase Auth error codes to user-friendly messages', () => {
    expect(authErrorMessage({ code: 'auth/invalid-credential' })).toBe('The email or password is not right.');
    expect(authErrorMessage({ code: 'auth/wrong-password' })).toBe('The email or password is not right.');
    expect(authErrorMessage({ code: 'auth/user-not-found' })).toBe('The email or password is not right.');
    expect(authErrorMessage({ code: 'auth/email-already-in-use' })).toBe(
      'An account with this email already exists. Sign in instead.',
    );
    expect(authErrorMessage({ code: 'auth/invalid-email' })).toBe('That email address is not valid.');
    expect(authErrorMessage({ code: 'auth/weak-password' })).toBe('Choose a longer password.');
    expect(authErrorMessage({ code: 'auth/too-many-requests' })).toBe(
      'Too many attempts. Wait a minute and try again.',
    );
    expect(authErrorMessage({ code: 'auth/network-request-failed' })).toBe(
      'No connection. Signing in needs the internet the first time.',
    );
  });

  it('returns generic fallback for unknown or missing error codes', () => {
    expect(authErrorMessage({ code: 'auth/unknown' })).toBe('Something went wrong. Try again.');
    expect(authErrorMessage(new Error('boom'))).toBe('Something went wrong. Try again.');
    expect(authErrorMessage(null)).toBe('Something went wrong. Try again.');
  });
});

