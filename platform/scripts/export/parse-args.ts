import { firebaseProjectId, type FirebaseProjectId } from "../deploy/project-id.ts";
import { flagValue } from "../provision/parse-args.ts";
import { exportOutDir, type ExportOutDir } from "./export-out-dir.ts";

/** What `npm run export` needs: the Household's project and the directory the dump goes into. */
export interface ExportArgs {
  readonly projectId: FirebaseProjectId;
  readonly outDir: ExportOutDir;
}

const USAGE = "Usage: --project <id> --out <dir>";

/** Reads `--project <id>` and `--out <dir>` out of CLI args; throws a usage error if either is missing. */
export function parseExportArgs(args: readonly string[]): ExportArgs {
  return {
    projectId: firebaseProjectId(flagValue(args, "--project", USAGE)),
    outDir: exportOutDir(flagValue(args, "--out", USAGE)),
  };
}
