import { doc, updateDoc, type Firestore } from 'firebase/firestore'
import { recipes } from 'data-platform'
import { watchRecipes } from 'data-platform/client'
import type { Recipes } from './recipes.ts'

/** `Recipes` over the platform's `recipes` collection; a document that does not parse as a Recipe is left out of the list. */
export function firestoreRecipes(db: Firestore): Recipes {
  return {
    watch: (listener, onError) => watchRecipes(db, listener, onError),
    setServings: (id, servings) => updateDoc(doc(db, recipes.RECIPES_COLLECTION, id), { servings }),
  }
}
