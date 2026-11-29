import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Firestore } from "firebase-admin/firestore";
import { decodeValue } from "../export/encode.ts";
import type { ExportedDoc } from "../export/export-household.ts";

/** Thrown when the target already holds documents and the restore wasn't told to overwrite. */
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

/** The collection path an export file holds: the inverse of `exportFileName`. */
function collectionPathOf(fileName: string): string {
  return decodeURIComponent(fileName.slice(0, -".json".length));
}

/**
 * Loads an export directory written by `exportHousehold` into `db`. Refuses a target that holds any
 * collection, throwing {@link RestoreTargetNotEmptyError}, unless `overwrite` is set; with it, each
 * exported document replaces the document at its path, and documents the export doesn't list are
 * left alone. A `data: null` entry (a parent of a subcollection) writes nothing. Returns the number
 * of documents written.
 */
export async function restoreHousehold(
  db: Firestore,
  inDir: string,
  options: { readonly overwrite: boolean },
): Promise<number> {
  const existing = await db.listCollections();
  if (existing.length > 0 && !options.overwrite) {
    throw new RestoreTargetNotEmptyError(existing.map((c) => c.id));
  }
  const writer = db.bulkWriter();
  let written = 0;
  for (const fileName of (await readdir(inDir)).filter((name) => name.endsWith(".json"))) {
    const collectionPath = collectionPathOf(fileName);
    const docs = JSON.parse(await readFile(join(inDir, fileName), "utf8")) as ExportedDoc[];
    for (const doc of docs) {
      if (doc.data === null) continue;
      void writer.set(
        db.collection(collectionPath).doc(doc.id),
        decodeValue(db, doc.data) as FirebaseFirestore.DocumentData,
      );
      written += 1;
    }
  }
  await writer.close();
  return written;
}
