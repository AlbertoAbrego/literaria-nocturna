import bcrypt from "bcryptjs";

const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_BYTES = 72;
const DEFAULT_WORK_FACTOR = 12;
const MIN_WORK_FACTOR = 4;
const MAX_WORK_FACTOR = 31;

export function getWorkFactor(): number {
  const raw = process.env.BCRYPT_WORK_FACTOR;
  if (!raw) return DEFAULT_WORK_FACTOR;
  const parsed = parseInt(raw, 10);
  if (Number.isInteger(parsed) && parsed >= MIN_WORK_FACTOR && parsed <= MAX_WORK_FACTOR) {
    return parsed;
  }
  return DEFAULT_WORK_FACTOR;
}

export async function hashPassword(plaintext: string): Promise<string> {
  if (typeof plaintext !== "string" || plaintext.length === 0) {
    throw new Error("Password is required");
  }
  if (plaintext.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  if (Buffer.byteLength(plaintext, "utf8") > MAX_PASSWORD_BYTES) {
    throw new Error(`Password must not exceed ${MAX_PASSWORD_BYTES} bytes`);
  }
  const workFactor = getWorkFactor();
  return bcrypt.hash(plaintext, workFactor);
}

export async function comparePassword(plaintext: string, hash: string): Promise<boolean> {
  if (typeof plaintext !== "string" || typeof hash !== "string") {
    return false;
  }
  return bcrypt.compare(plaintext, hash);
}
