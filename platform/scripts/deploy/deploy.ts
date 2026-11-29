import { execFileSync } from "node:child_process";
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { MIN_REQUIRED_PLATFORM, PLATFORM_DOC_PATH, PLATFORM_VERSION, type PlatformMeta } from "../../src/core/platform.ts";
import { parseProjectId } from "./parse-args.ts";
import { runDeploy } from "./deploy-order.ts";
import { MIGRATIONS } from "./migrations/index.ts";
import { platformMetaWrite, readAppliedMigrations, recordMigrationWrite } from "./platform-doc.ts";
import { runMigrations } from "./run-migrations.ts";

const projectId = parseProjectId(process.argv.slice(2));

/**
 * Admin SDK credentials bypass Firestore security rules entirely, which is why `meta/platform`'s
 * own rule can stay `allow write: if false` for every client: only a deploy running with a
 * service account (or, locally, `gcloud auth application-default login`) can reach this. The same
 * bypass is why the referenceCount backfill migration can read a Household still on pre-0.3.0 data at
 * all — those documents fail `shopSchema`/`categorySchema` and every rule that reads them.
 *
 * Ordered (see `runDeploy`) so a failure never leaves `meta/platform` claiming a version whose
 * rules aren't live.
 */
const credential = applicationDefault();
const app = initializeApp({ credential, projectId });
const db = getFirestore(app);
const platformDoc = db.doc(PLATFORM_DOC_PATH);
const platformMeta: PlatformMeta = { version: PLATFORM_VERSION, minRequiredPlatform: MIN_REQUIRED_PLATFORM };

/**
 * Lists rulesets rather than reading Firestore: listing needs the same Firebase Rules Admin and
 * Service Usage Consumer roles the rules deploy itself needs, so a service account missing either
 * fails here, before the rules deploy runs, instead of only inside it.
 */
async function checkRulesCredential(): Promise<void> {
  const { access_token: accessToken } = await credential.getAccessToken();
  const response = await fetch(
    `https://firebaserules.googleapis.com/v1/projects/${projectId}/rulesets?pageSize=1`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!response.ok) {
    throw new Error(`credential check failed: ${response.status} ${await response.text()}`);
  }
}

/**
 * Runs the migrations `meta/platform` doesn't list as applied, recording each as it finishes with
 * a merge so the rest of the doc is left alone.
 */
async function applyMigrations(): Promise<void> {
  const applied = readAppliedMigrations((await platformDoc.get()).data());
  const ran = await runMigrations(MIGRATIONS, {
    context: db,
    applied,
    record: async (id) => {
      const { data, options } = recordMigrationWrite(id);
      await platformDoc.set(data, options);
    },
  });
  console.log(ran.length === 0 ? "migrations: none to run" : `migrations: ran ${ran.join(", ")}`);
}

await runDeploy({
  checkCredential: checkRulesCredential,
  runMigrations: applyMigrations,
  deployRules: () => {
    execFileSync("npx", ["firebase", "deploy", "--only", "firestore:rules", "--project", projectId], {
      stdio: "inherit",
    });
  },
  writePlatformMeta: async () => {
    const { data, options } = platformMetaWrite(platformMeta);
    await platformDoc.set(data, options);
  },
});
