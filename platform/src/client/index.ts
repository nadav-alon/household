export { initFirebase, terminateFirebase } from "./init-firebase.ts";
export type { FirebaseClient, InitFirebaseOptions, LocalKit } from "./init-firebase.ts";
export {
  firebaseWebConfig,
  InvalidFirebaseWebConfigError,
  isFirebaseWebConfig,
} from "./web-config.ts";
export type { FirebaseWebConfig } from "./web-config.ts";
export {
  clearFirebaseWebConfig,
  FIREBASE_CONFIG_STORAGE_KEY,
  getStoredFirebaseWebConfig,
  saveFirebaseWebConfig,
} from "./config-storage.ts";
export type { ConfigStorage } from "./config-storage.ts";
export { deviceTransferUrl, parseConfigFragment } from "./device-transfer.ts";
export { authClient } from "./auth-client.ts";
export type { AuthClient, AuthUser } from "./auth-client.ts";
export {
  claimHousehold,
  householdExists,
  isHouseholdMember,
  joinFromInvite,
} from "./household.ts";
export { isRulesRefusal } from "./rules-refusal.ts";
export { setIngredientBought, setRecipeWanted } from "./recipe-wanted.ts";
export {
  setRecipeIngredientShop,
  UnknownShopError,
  watchRecipeIngredientShop,
} from "./recipe-ingredient-shop.ts";
export { linkIngredientToItem, linkIngredientsToItem } from "./recipe-ingredient-link.ts";
export type { SeenIngredient } from "./recipe-ingredient-link.ts";
export { setItemState } from "./item-state.ts";
export { addCatalogueItem, ItemNameTakenError } from "./catalogue-item.ts";
export type { NewCatalogueItem } from "./catalogue-item.ts";
export { createTag, renameTag, restoreTag, softDeleteTag } from "./tag.ts";
export { createAisle, renameAisle, restoreAisle, softDeleteAisle } from "./aisle.ts";
export { watchRecipes } from "./watch-recipes.ts";
export type { WatchedRecipe } from "./watch-recipes.ts";
export { watchItems } from "./watch-items.ts";
export type { WatchedItem, WatchItemsOptions } from "./watch-items.ts";
