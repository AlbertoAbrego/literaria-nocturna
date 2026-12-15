import { resolve } from "node:path";
import { MongoClient } from "mongodb";
import { loadEnvFile } from "./env";

// Story 49: self-contained administrator bootstrap for the authentication
// E2E suite. The backend has no admin user out of the box (provisioning is an
// operator step via `init-admin`), and CI/staging never provide credentials,
// so the suite upserts its own fixed test administrator directly into the
// database named by `backend/.env` — the same database global setup already
// seeds books into. Staging runs never call this (no database access by
// design); the login-dependent tests skip there instead.
export const E2E_ADMIN_EMAIL = "e2e-admin@literaria.test";
export const E2E_ADMIN_PASSWORD = "Story49-E2E-Admin!";

// Precomputed bcryptjs hash (work factor 12) of E2E_ADMIN_PASSWORD. The
// backend compares with bcrypt regardless of work factor, and hashing at
// runtime would add a ~250ms cost per run for no benefit. If the password
// changes, regenerate with:
//   require("bcryptjs").hash("<new password>", 12)
export const E2E_ADMIN_PASSWORD_HASH =
  "$2b$12$AO8.v2WVkcC7OA1oy6JZxOmC1zlaDqYBWmzc/WsWvKAnpMT39RwTy";

// Idempotent: safe to run on every suite execution and across parallel
// workers. Overwrites passwordHash and role so a stale or renamed account
// from an earlier run can never leave the suite with unusable credentials.
export async function ensureE2EAdmin(): Promise<void> {
  const env = loadEnvFile(resolve("backend/.env"));
  const mongodbUri = env.MONGODB_URI;
  if (!mongodbUri) {
    throw new Error(
      "MONGODB_URI environment variable is required to bootstrap the E2E administrator. " +
        "Configure it in backend/.env.",
    );
  }

  const client = new MongoClient(mongodbUri);
  await client.connect();
  try {
    const now = new Date();
    const result = await client
      .db()
      .collection("users")
      .updateOne(
        { email: E2E_ADMIN_EMAIL },
        {
          $set: {
            email: E2E_ADMIN_EMAIL,
            passwordHash: E2E_ADMIN_PASSWORD_HASH,
            role: "admin",
            updatedAt: now,
          },
          $setOnInsert: { createdAt: now },
        },
        { upsert: true },
      );
    console.log(
      `[E2E Admin] Ensured administrator ${E2E_ADMIN_EMAIL} ` +
        `(matched=${result.matchedCount}, upserted=${result.upsertedCount})`,
    );
  } finally {
    await client.close();
  }
}
