import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { Secret, TOTP } from "otpauth";

function encryptionKey() {
  const encoded = process.env.ADMIN_MFA_ENCRYPTION_KEY;
  const key = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
  if (key.byteLength !== 32)
    throw Error("ADMIN_MFA_ENCRYPTION_KEY must contain 32 bytes in base64.");
  return key;
}

export function adminMfaConfigured() {
  try {
    encryptionKey();
    return true;
  } catch {
    return false;
  }
}

export function newAuthenticator(email: string) {
  return new TOTP({
    issuer: "Vesper Admin",
    label: email,
    secret: new Secret({ size: 20 }),
  });
}

export function encryptAuthenticator(userId: string, secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(Buffer.from(userId));
  const encrypted = Buffer.concat([
    cipher.update(secret, "utf8"),
    cipher.final(),
  ]);
  return [iv, cipher.getAuthTag(), encrypted]
    .map((bytes) => bytes.toString("base64url"))
    .join(".");
}

export function checkAuthenticator(
  userId: string,
  encrypted: string,
  code: string,
  at = Date.now(),
) {
  if (!/^\d{6}$/.test(code)) return null;
  try {
    const [iv, tag, ciphertext] = encrypted
      .split(".")
      .map((part) => Buffer.from(part, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
    decipher.setAAD(Buffer.from(userId));
    decipher.setAuthTag(tag);
    const secret = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");
    const otp = new TOTP({ secret: Secret.fromBase32(secret) });
    const delta = otp.validate({ token: code, timestamp: at, window: 1 });
    return delta === null ? null : Math.floor(at / 30000) + delta;
  } catch {
    return null;
  }
}
