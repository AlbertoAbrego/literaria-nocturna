import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { MongoClient } from "mongodb";
import { RUN_ID_PATH } from "./global-setup";
import { isStagingE2E, loadEnvFile } from "./helpers/env";

// Story 50: cleanup goes through MongoDB directly instead of anonymous
// DELETE /api/books/:id. After Story 48 those endpoints require an
// authenticated administrator session and a valid CSRF token, so an
// unauthenticated teardown would silently fail with 401 and leave run-scoped
// books behind. Direct database deletion matches how global setup seeds the
// reference books and needs no session machinery.
async function deleteRunBooksViaMongo(runId: string): Promise<number> {
  const env = loadEnvFile(resolve("backend/.env"));
  const mongodbUri = env.MONGODB_URI;
  if (!mongodbUri) {
    console.warn(
      "[E2E Global Teardown] MONGODB_URI not configured; skipping cleanup",
    );
    return 0;
  }

  const client = new MongoClient(mongodbUri);
  await client.connect();
  try {
    const result = await client
      .db()
      .collection("books")
      .deleteMany({ title: { $regex: `^E2E:${runId}:` } });
    return result.deletedCount;
  } finally {
    await client.close();
  }
}

export default async function globalTeardown(): Promise<void> {
  const isStaging = isStagingE2E();
  const runIdFile = RUN_ID_PATH;

  let runId: string | null = null;
  try {
    runId = readFileSync(runIdFile, "utf-8").trim();
  } catch {
    console.log("[E2E Global Teardown] No run ID file found, skipping cleanup");
    return;
  }

  if (!runId) {
    console.log("[E2E Global Teardown] Empty run ID, skipping cleanup");
    return;
  }

  if (isStaging) {
    // Staging has no database access by design; the deployed API rejects
    // anonymous DELETE requests (Story 48), so there is nothing safe to call.
    console.log(
      `[E2E Global Teardown] Staging mode: skipping database cleanup for run ${runId}`,
    );
    return;
  }

  console.log(`[E2E Global Teardown] Cleaning up run ${runId}`);

  try {
    const deleted = await deleteRunBooksViaMongo(runId);
    console.log(`[E2E Global Teardown] Deleted ${deleted} test-owned books`);
  } catch (err) {
    console.warn(`[E2E Global Teardown] Error during cleanup: ${err}`);
  }
}
