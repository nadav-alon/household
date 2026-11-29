import { after, before, beforeEach } from "node:test";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";

/** Where a suite reads the emulator it booted in `setupRulesTestEnv()`. */
export interface RulesTestEnvRef {
  readonly env: RulesTestEnvironment;
}

/**
 * Boots the rules emulator once for the calling suite, clearing Firestore between tests and
 * tearing down after. Registers `before`/`beforeEach`/`after` in whatever suite is calling it,
 * the same as if those hooks were written out inline.
 */
export function setupRulesTestEnv(): RulesTestEnvRef {
  const ref = {} as { env: RulesTestEnvironment };

  before(async () => {
    const projectId = process.env.GCLOUD_PROJECT;
    if (!projectId) {
      throw new Error(
        "GCLOUD_PROJECT is not set; run this suite through `npm run test:rules`",
      );
    }

    ref.env = await initializeTestEnvironment({
      projectId,
      firestore: {
        rules: readFileSync("firestore.rules", "utf8"),
      },
    });
  });

  beforeEach(async () => {
    await ref.env.clearFirestore();
  });

  after(async () => {
    await ref.env.cleanup();
  });

  return ref;
}

/** Runs `use` against an Admin SDK Firestore on the rules emulator, on its own app that is deleted after. */
export async function withAdminDb<T>(use: (db: Firestore) => Promise<T>): Promise<T> {
  const app = initializeApp({ projectId: process.env.GCLOUD_PROJECT }, `admin-${randomUUID()}`);
  try {
    return await use(getFirestore(app));
  } finally {
    await deleteApp(app);
  }
}
