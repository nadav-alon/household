import type { Firestore } from "firebase-admin/firestore";
import type { Migration } from "../run-migrations.ts";
import { referenceCountBackfill } from "./001-reference-count-backfill.ts";
import { itemFoodsBackfill } from "./002-item-foods-backfill.ts";

/**
 * Every data migration, in the order deploy runs the unapplied ones. Add a step as the next
 * numbered file in this directory and append it here; never renumber or reorder an applied one,
 * since `meta/platform` records them by id. Each step must be idempotent.
 */
export const MIGRATIONS: readonly Migration<Firestore>[] = [referenceCountBackfill, itemFoodsBackfill];
