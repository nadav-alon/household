import type { DocumentReference, Firestore, doc, getDoc } from "firebase/firestore";
import { type Recipe, type RecipeId } from "../recipes/recipe.ts";
/** The Firestore calls `readLiveRecipe` makes, injectable so a test can observe them. */
export type ReadLiveRecipeDeps = {
    readonly doc: typeof doc;
    readonly getDoc: typeof getDoc;
};
/** The reference to a Recipe and its live data; throws for an unknown or soft-deleted Recipe. */
export declare function readLiveRecipe(deps: ReadLiveRecipeDeps, db: Firestore, id: RecipeId): Promise<{
    readonly ref: DocumentReference;
    readonly recipe: Recipe;
}>;
