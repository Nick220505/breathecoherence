import { randomInt } from 'node:crypto';

/** The request limits count by address, so every window has its own. */
export function getAddressHeaders(): Record<string, string> {
  const address = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
  return { 'x-forwarded-for': address, 'x-real-ip': address };
}
