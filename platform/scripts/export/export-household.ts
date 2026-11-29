import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { CollectionReference, Firestore } from "firebase-admin/firestore";
import { encodeValue } from "./encode.ts";

/**
 * One document in a dump file: its id and its fields in the {@link encodeValue} format. `data` is
 * `null` for a document that only exists as the parent of a subcollection.
 */
export interface ExportedDoc {
  readonly id: string;
  readonly data: unknown | null;
}

/**
 * The file a collection is dumped to: its full path, so a subcollection (`state/milk/history`)
 * never collides with a top-level collection of the same name. The path is URI-encoded to drop its slashes.
 */
export function exportFileName(collectionPath: string): string {
  return `${encodeURIComponent(collectionPath)}.json`;
}

/** The collection path an export file holds: the inverse of {@link exportFileName}. */
export function collectionPathOf(fileName: string): string {
  return decodeURIComponent(fileName.slice(0, -".json".length));
}

/**
 * Writes every collection of the Household, subcollections included, to `outDir`: one
 * `<collection path>.json` file per collection, an array of {@link ExportedDoc}. A document that
 * only exists as the parent of a subcollection has no fields of its own and is listed with `data: null`, and its
 * subcollections are dumped too. Returns the collection paths written.
 */
export async function exportHousehold(db: Firestore, outDir: string): Promise<readonly string[]> {
  await mkdir(outDir, { recursive: true });
  const written: string[] = [];

  async function dump(collection: CollectionReference): Promise<void> {
    const refs = await collection.listDocuments();
    const snapshots = refs.length === 0 ? [] : await db.getAll(...refs);
    const docs: ExportedDoc[] = snapshots
      .map((snapshot) => ({ id: snapshot.id, data: snapshot.exists ? encodeValue(snapshot.data()) : null }));
    await writeFile(join(outDir, exportFileName(collection.path)), JSON.stringify(docs, null, 2));
    written.push(collection.path);
    for (const ref of refs) {
      for (const sub of await ref.listCollections()) await dump(sub);
    }
  }

  for (const collection of await db.listCollections()) await dump(collection);
  return written;
}
