import { firebaseProjectId, type FirebaseProjectId } from "../deploy/project-id.ts";
import { flagValue } from "../provision/parse-args.ts";
import { restoreInDir, type RestoreInDir } from "./restore-in-dir.ts";

/** What `npm run restore` needs: the project to load into, the export directory, and whether a non-empty project may be written over. */
export interface RestoreArgs {
  readonly projectId: FirebaseProjectId;
  readonly inDir: RestoreInDir;
  readonly overwrite: boolean;
}

const USAGE = "Usage: --project <id> --in <dir> [--overwrite]";

/** Reads `--project <id>`, `--in <dir>` and the optional `--overwrite` out of CLI args; throws a usage error if either value is missing. */
export function parseRestoreArgs(args: readonly string[]): RestoreArgs {
  return {
    projectId: firebaseProjectId(flagValue(args, "--project", USAGE)),
    inDir: restoreInDir(flagValue(args, "--in", USAGE)),
    overwrite: args.includes("--overwrite"),
  };
}
