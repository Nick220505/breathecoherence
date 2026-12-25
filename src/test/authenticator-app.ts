import { createHmac } from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const PERIOD_MILLISECONDS = 30_000;

/** The code an authenticator app shows now for the address in the QR code. */
export function getAuthenticatorCode(authenticatorUri: string): string {
  const secret = new URL(authenticatorUri).searchParams.get('secret') ?? '';
  const bits = [...secret]
    .map((letter) =>
      BASE32_ALPHABET.indexOf(letter).toString(2).padStart(5, '0'),
    )
    .join('');
  const key = Buffer.from(
    (bits.match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)),
  );

  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(
    BigInt(Math.floor(Date.now() / PERIOD_MILLISECONDS)),
  );
  const digest = createHmac('sha1', key).update(counter).digest();
  const offset = digest.readUInt8(digest.length - 1) % 16;
  const code = (digest.readUInt32BE(offset) % 2 ** 31) % 1_000_000;
  return String(code).padStart(6, '0');
}
