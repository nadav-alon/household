import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { exportHousehold } from "./export-household.ts";
import { parseExportArgs } from "./parse-args.ts";

const { projectId, outDir } = parseExportArgs(process.argv.slice(2));

/** Admin SDK credentials, as in `npm run deploy`; with FIRESTORE_EMULATOR_HOST set it reads the emulator instead. */
const app = initializeApp({ credential: applicationDefault(), projectId });
const written = await exportHousehold(getFirestore(app), outDir);
console.log(`Exported ${written.length} collections to ${outDir}`);
