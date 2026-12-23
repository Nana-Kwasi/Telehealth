const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';

/** Generate a one-time login password (avoid ambiguous chars), from the browser's secure random source. */
export function generateTemporaryPassword(length = 12) {
  // Discard values past the last full multiple, so every character is equally likely.
  const limit = 256 - (256 % CHARS.length);
  const byte = new Uint8Array(1);
  let pw = '';
  while (pw.length < length) {
    window.crypto.getRandomValues(byte);
    if (byte[0] < limit) pw += CHARS[byte[0] % CHARS.length];
  }
  return pw;
}
