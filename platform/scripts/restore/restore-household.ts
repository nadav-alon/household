import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Firestore } from "firebase-admin/firestore";
import { decodeValue } from "../export/encode.ts";
import { collectionPathOf, type ExportedDoc } from "../export/export-household.ts";
import type { RestoreInDir } from "./restore-in-dir.ts";

/** Thrown when the target already holds a collection and the restore wasn't told to overwrite. */
export class RestoreTargetNotEmptyError extends Error {
  readonly collections: readonly string[];

  constructor(collections: readonly string[]) {
    super(
      `The target isn't empty (collections: ${collections.join(", ")}); pass --overwrite to restore over it`,
    );
    this.name = "RestoreTargetNotEmptyError";
    this.collections = collections;
  }
}

/** Reads one export file, failing with a message naming it if it isn't an array of exported documents. */
async function readExportFile(path: string): Promise<ExportedDoc[]> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    throw new Error(`${path} isn't valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!Array.isArray(parsed) || !parsed.every(isExportedDoc)) {
    throw new Error(`${path} isn't an export file: expected an array of { id, data } documents`);
  }
  return parsed;
}

function isExportedDoc(value: unknown): value is ExportedDoc {
  if (typeof value !== "object" || value === null || !("id" in value) || !("data" in value)) return false;
  const { id, data } = value;
  return typeof id === "string" && (data === null || (typeof data === "object" && !Array.isArray(data)));
}

/**
 * Loads an export directory written by `exportHousehold` into `db`. Refuses a target that holds any
 * collection, throwing {@link RestoreTargetNotEmptyError}, unless `overwrite` is set; with it, each
 * exported document replaces the document at its path, and documents the export doesn't list are
 * left alone. A `data: null` entry (a parent of a subcollection) writes nothing. Returns the number
 * of documents written. If any write fails, throws after the rest have been attempted, naming the
 * failed paths; the target is then part-loaded, and `overwrite` is how to retry.
 */
export async function restoreHousehold(
  db: Firestore,
  inDir: RestoreInDir,
  options: { readonly overwrite: boolean },
): Promise<number> {
  const existing = await db.listCollections();
  if (existing.length > 0 && !options.overwrite) {
    throw new RestoreTargetNotEmptyError(existing.map((c) => c.id));
  }
  const writer = db.bulkWriter();
  const failures: string[] = [];
  writer.onWriteError((error) => {
    failures.push(`${error.documentRef.path}: ${error.message}`);
    return false;
  });
  let written = 0;
  const pending: Promise<void>[] = [];
  for (const fileName of (await readdir(inDir)).filter((name) => name.endsWith(".json"))) {
    const collectionPath = collectionPathOf(fileName);
    for (const doc of await readExportFile(join(inDir, fileName))) {
      if (doc.data === null) continue;
      pending.push(
        writer
          .set(
            db.collection(collectionPath).doc(doc.id),
            decodeValue(db, doc.data) as FirebaseFirestore.DocumentData,
          )
          .then(
            () => {
              written += 1;
            },
            () => undefined,
          ),
      );
    }
  }
  await writer.close();
  await Promise.all(pending);
  if (failures.length > 0) {
    throw new Error(
      `${failures.length} writes failed (${written} succeeded), so the target is part-loaded; fix the cause and re-run with --overwrite:\n${failures.join("\n")}`,
    );
  }
  return written;
}
