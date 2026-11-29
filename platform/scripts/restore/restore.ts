import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { parseRestoreArgs } from "./parse-args.ts";
import { restoreHousehold } from "./restore-household.ts";

const { projectId, inDir, overwrite } = parseRestoreArgs(process.argv.slice(2));

/** Admin SDK credentials, as in `npm run export`; with FIRESTORE_EMULATOR_HOST set it writes to the emulator instead. */
const app = initializeApp({ credential: applicationDefault(), projectId });
const written = await restoreHousehold(getFirestore(app), inDir, { overwrite });
console.log(`Restored ${written} documents from ${inDir}`);
