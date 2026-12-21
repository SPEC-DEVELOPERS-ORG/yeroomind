import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { env } from "../config/env.js";

const BCRYPT_ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function hashPhone(phone: string): string {
  const digits = normalizePhoneDigits(phone);
  return crypto
    .createHmac("sha256", env.phoneHashSecret)
    .update(digits)
    .digest("hex");
}

export function getPhoneLast4(phone: string): string {
  const digits = normalizePhoneDigits(phone);
  return digits.slice(-4).padStart(4, "0");
}

export function generateAccessSecret(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function hashAccessSecret(secret: string): string {
  return crypto.createHash("sha256").update(secret).digest("hex");
}

export function verifyAccessSecret(
  secret: string,
  expectedHash: string,
): boolean {
  const actualHex = hashAccessSecret(secret);
  const actualBuf = Buffer.from(actualHex, "hex");
  const expectedBuf = Buffer.from(expectedHash, "hex");

  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}
