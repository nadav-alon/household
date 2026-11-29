import { parseProjectId } from "../deploy/parse-args.ts";
import type { FirebaseProjectId } from "../deploy/project-id.ts";

/** What `npm run export` needs: the Household's project and the directory the dump goes into. */
export interface ExportArgs {
  readonly projectId: FirebaseProjectId;
  readonly outDir: string;
}

/** Reads `--project <id>` and `--out <dir>` out of CLI args; throws a usage error if either is missing. */
export function parseExportArgs(args: readonly string[]): ExportArgs {
  const outIndex = args.indexOf("--out");
  const outDir = outIndex === -1 ? undefined : args[outIndex + 1];
  if (outDir === undefined || outDir === "" || outDir.startsWith("--")) {
    throw new Error("Usage: --project <id> --out <dir>");
  }
  try {
    return { projectId: parseProjectId(args), outDir };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Usage:")) {
      throw new Error("Usage: --project <id> --out <dir>");
    }
    throw error;
  }
}
