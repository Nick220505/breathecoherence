import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  sign,
} from 'node:crypto';

type CborValue = number | string | Uint8Array | Map<CborValue, CborValue>;

const encodeHead = (majorType: number, length: number) => {
  const type = majorType << 5;
  if (length < 24) return Buffer.from([type | length]);
  if (length < 256) return Buffer.from([type | 24, length]);
  return Buffer.from([type | 25, length >> 8, length & 255]);
};

const encodeCbor = (value: CborValue): Buffer => {
  if (typeof value === 'number')
    return value < 0 ? encodeHead(1, -1 - value) : encodeHead(0, value);
  if (typeof value === 'string')
    return Buffer.concat([
      encodeHead(3, Buffer.byteLength(value)),
      Buffer.from(value),
    ]);
  if (value instanceof Map)
    return Buffer.concat([
      encodeHead(5, value.size),
      ...[...value].flat().map(encodeCbor),
    ]);
  return Buffer.concat([encodeHead(2, value.length), value]);
};

const hash = (data: string | Uint8Array) =>
  createHash('sha256').update(data).digest();

const USER_IS_PRESENT = 0x01;
const USER_IS_VERIFIED = 0x04;
const HAS_CREDENTIAL = 0x40;

interface CeremonyOptions {
  challenge: string;
  /** False when the person only touched the device, without a face or a PIN. */
  isVerified?: boolean;
  origin?: string;
}

/** A phone or a computer that keeps one passkey, as a browser would use it. */
export function createPasskeyDevice(domain: string, siteOrigin: string) {
  const { publicKey, privateKey } = generateKeyPairSync('ec', {
    namedCurve: 'P-256',
  });
  const { x = '', y = '' } = publicKey.export({ format: 'jwk' });
  const credentialId = randomBytes(16);
  const id = credentialId.toString('base64url');

  const describeCeremony = (
    type: 'webauthn.create' | 'webauthn.get',
    { challenge, isVerified = true, origin = siteOrigin }: CeremonyOptions,
  ) => {
    const isNew = type === 'webauthn.create';
    const flags =
      USER_IS_PRESENT |
      (isVerified ? USER_IS_VERIFIED : 0) |
      (isNew ? HAS_CREDENTIAL : 0);
    return {
      clientData: Buffer.from(
        JSON.stringify({ type, challenge, origin, crossOrigin: false }),
      ),
      authenticatorData: Buffer.concat([
        hash(domain),
        Buffer.from([flags]),
        Buffer.alloc(4),
      ]),
    };
  };

  const credential = {
    id,
    rawId: id,
    type: 'public-key',
    clientExtensionResults: {},
  };

  return {
    register(options: CeremonyOptions) {
      const { clientData, authenticatorData } = describeCeremony(
        'webauthn.create',
        options,
      );
      const key = encodeCbor(
        new Map<CborValue, CborValue>([
          [1, 2],
          [3, -7],
          [-1, 1],
          [-2, Buffer.from(x, 'base64url')],
          [-3, Buffer.from(y, 'base64url')],
        ]),
      );
      const attestation = encodeCbor(
        new Map<CborValue, CborValue>([
          ['fmt', 'none'],
          ['attStmt', new Map()],
          [
            'authData',
            Buffer.concat([
              authenticatorData,
              Buffer.alloc(16),
              Buffer.from([0, credentialId.length]),
              credentialId,
              key,
            ]),
          ],
        ]),
      );
      return {
        ...credential,
        response: {
          clientDataJSON: clientData.toString('base64url'),
          attestationObject: attestation.toString('base64url'),
          transports: ['internal'],
        },
      };
    },

    signIn(options: CeremonyOptions) {
      const { clientData, authenticatorData } = describeCeremony(
        'webauthn.get',
        options,
      );
      const signature = sign(
        'sha256',
        Buffer.concat([authenticatorData, hash(clientData)]),
        privateKey,
      );
      return {
        ...credential,
        response: {
          clientDataJSON: clientData.toString('base64url'),
          authenticatorData: authenticatorData.toString('base64url'),
          signature: signature.toString('base64url'),
        },
      };
    },
  };
}
