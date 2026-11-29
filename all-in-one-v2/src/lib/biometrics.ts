import { BiometricCredential } from '@/src/types/store';

export type BiometricMethod = 'faceid' | 'fingerprint' | 'passkey';

export interface BiometricCapability {
  webAuthnSupported: boolean;
  platformAuthenticatorAvailable: boolean;
  recommendedMethod: BiometricMethod;
  sensorLabel: string;
  deviceLabel: string;
  inIframe: boolean;
}

function randomChallenge(length = 32): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(length);
  const bytes = new Uint8Array(buf);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuffer(base64Url: string): ArrayBuffer {
  const padded = base64Url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((base64Url.length + 3) % 4);
  const binary = atob(padded);
  const buf = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return buf;
}

export function detectDeviceBiometricInfo(): {
  recommendedMethod: BiometricMethod;
  sensorLabel: string;
  deviceLabel: string;
  inIframe: boolean;
} {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const isMac = /Macintosh|Mac OS X/i.test(ua) && !isIOS;
  const isWindows = /Windows/i.test(ua);

  let recommendedMethod: BiometricMethod = 'fingerprint';
  let sensorLabel = 'Fingerprint / Biometrics';
  let deviceLabel = 'Mobile Device';

  if (isIOS) {
    recommendedMethod = 'faceid';
    sensorLabel = /iPad/i.test(ua) ? 'Face ID / Touch ID' : 'Face ID';
    deviceLabel = /iPad/i.test(ua) ? 'iPad · Face ID' : 'iPhone · Face ID';
  } else if (isAndroid) {
    recommendedMethod = 'fingerprint';
    sensorLabel = 'Fingerprint / Face Unlock';
    deviceLabel = 'Android · Biometrics';
  } else if (isMac) {
    recommendedMethod = 'fingerprint';
    sensorLabel = 'Touch ID / Passkey';
    deviceLabel = 'Mac · Touch ID';
  } else if (isWindows) {
    recommendedMethod = 'faceid';
    sensorLabel = 'Windows Hello (Face / Fingerprint)';
    deviceLabel = 'Windows Hello';
  }

  let inIframe = false;
  try {
    inIframe = typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    inIframe = true;
  }

  return { recommendedMethod, sensorLabel, deviceLabel, inIframe };
}

export async function getBiometricCapability(): Promise<BiometricCapability> {
  const info = detectDeviceBiometricInfo();
  const webAuthnSupported =
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.credentials !== 'undefined';

  let platformAuthenticatorAvailable = false;
  if (webAuthnSupported && typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
    try {
      platformAuthenticatorAvailable = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      platformAuthenticatorAvailable = false;
    }
  }

  return {
    webAuthnSupported,
    platformAuthenticatorAvailable,
    ...info,
  };
}

export type WebAuthnResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: 'unsupported' | 'blocked' | 'cancelled' | 'error'; message: string };

export async function enrollWebAuthnBiometric(params: {
  userId: string;
  userName: string;
  userDisplayName: string;
  preferredMethod: BiometricMethod;
  deviceLabel: string;
}): Promise<WebAuthnResult<BiometricCredential>> {
  if (
    typeof window === 'undefined' ||
    typeof window.PublicKeyCredential === 'undefined' ||
    !navigator.credentials?.create
  ) {
    return { ok: false, reason: 'unsupported', message: 'WebAuthn is not supported in this browser.' };
  }

  try {
    const challenge = randomChallenge(32);
    const userIdBytes = new TextEncoder().encode(params.userId || 'ganacsipro-user');
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'GanacsiPro Business OS',
          id: window.location.hostname || 'localhost',
        },
        user: {
          id: userIdBytes,
          name: params.userName,
          displayName: params.userDisplayName,
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 }, // ES256
          { type: 'public-key', alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 45000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return { ok: false, reason: 'cancelled', message: 'Biometric enrollment was cancelled.' };
    }

    const now = new Date().toISOString();
    return {
      ok: true,
      data: {
        id: bufferToBase64Url(credential.rawId),
        deviceName: params.deviceLabel,
        method: params.preferredMethod,
        enrolledAt: now,
        lastVerifiedAt: now,
        mode: 'webauthn',
      },
    };
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    const msg = err instanceof Error ? err.message : 'Biometric prompt failed';
    if (name === 'SecurityError' || /permissions policy|not enabled in this document|cross-origin/i.test(msg)) {
      return { ok: false, reason: 'blocked', message: msg };
    }
    if (name === 'NotAllowedError') {
      return { ok: false, reason: 'cancelled', message: msg };
    }
    return { ok: false, reason: 'error', message: msg };
  }
}

export async function verifyWebAuthnBiometric(credentialId?: string): Promise<WebAuthnResult<{ verifiedAt: string }>> {
  if (
    typeof window === 'undefined' ||
    typeof window.PublicKeyCredential === 'undefined' ||
    !navigator.credentials?.get
  ) {
    return { ok: false, reason: 'unsupported', message: 'WebAuthn is not supported in this browser.' };
  }

  try {
    const allowCredentials: PublicKeyCredentialDescriptor[] | undefined =
      credentialId && !credentialId.startsWith('bio-seed-') && !credentialId.startsWith('bio-device-')
        ? [
            {
              type: 'public-key',
              id: base64UrlToBuffer(credentialId),
              transports: ['internal'],
            },
          ]
        : undefined;

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: randomChallenge(32),
        rpId: window.location.hostname || 'localhost',
        userVerification: 'required',
        timeout: 45000,
        ...(allowCredentials ? { allowCredentials } : {}),
      },
    });

    if (!assertion) {
      return { ok: false, reason: 'cancelled', message: 'Verification cancelled.' };
    }

    return { ok: true, data: { verifiedAt: new Date().toISOString() } };
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    const msg = err instanceof Error ? err.message : 'Verification failed';
    if (name === 'SecurityError' || /permissions policy|not enabled in this document|cross-origin/i.test(msg)) {
      return { ok: false, reason: 'blocked', message: msg };
    }
    if (name === 'NotAllowedError') {
      return { ok: false, reason: 'cancelled', message: msg };
    }
    return { ok: false, reason: 'error', message: msg };
  }
}
