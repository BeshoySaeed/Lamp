import { randomBytes, scrypt, scryptSync, timingSafeEqual } from "node:crypto";
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPasswordAsync(password: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + "." + (await derive(password, salt)).toString("hex");
}

export async function verifyPasswordAsync(password: string, encoded: string) {
  const [salt, hash] = encoded.split(".");
  if (!salt || !hash || !/^[a-f0-9]{128}$/.test(hash)) return false;
  return timingSafeEqual(
    Buffer.from(hash, "hex"),
    await derive(password, salt),
  );
}
export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + "." + scryptSync(password, salt, 64).toString("hex");
}
export function verifyPassword(password: string, encoded: string) {
  const [salt, hash] = encoded.split(".");
  if (!salt || !hash || !/^[a-f0-9]{128}$/.test(hash)) return false;
  return timingSafeEqual(
    Buffer.from(hash, "hex"),
    scryptSync(password, salt, 64),
  );
}
