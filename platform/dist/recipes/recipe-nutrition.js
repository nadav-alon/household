import { kcal, grams, scaleNutrition } from "../nutrition/nutrition.js";
/** No Foods at all, for a Recipe whose Foods are not wanted. */
export const NO_FOODS = new Map();
const foodServings = (value) => value;
function amountOf(ingredient, items, foods) {
    if (ingredient.itemId === undefined)
        return { reason: "no item" };
    const item = items.get(ingredient.itemId);
    if (item === undefined || item.deletedAt !== undefined)
        return { reason: "item gone" };
    const food = foods.get(ingredient.itemId);
    if (food === undefined)
        return { reason: "no food" };
    const { quantity, unit } = ingredient;
    if (quantity === undefined)
        return { reason: "no quantity" };
    switch (unit) {
        case "piece":
            return { food, servings: foodServings(quantity) };
        case "g":
        case "kg": {
            if (food.gramsPerServing === undefined)
                return { reason: "no grams" };
            return { food, servings: foodServings((unit === "kg" ? quantity * 1000 : quantity) / food.gramsPerServing) };
        }
        case "ml":
        case "l": {
            if (food.mlPerServing === undefined)
                return { reason: "no ml" };
            return { food, servings: foodServings((unit === "l" ? quantity * 1000 : quantity) / food.mlPerServing) };
        }
        default:
            return { reason: "unit does not convert" };
    }
}
/**
 * The Recipe's Nutrition per Serving added up from its Ingredients' Items' Foods: g and kg through the
 * Food's grams per Serving, ml and l through its ml per Serving, a piece as one Serving; tsp, tbsp, cup
 * and a quantity with no unit do not convert. Assumed Ingredients are staples taken as at home and add
 * nothing. Complete only when something was added up, every Ingredient converts, and the Recipe has
 * Servings to divide by.
 */
export function computeNutrition(recipe, items, foods) {
    const blockers = [];
    let counted = 0;
    let total = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
    for (const ingredient of recipe.ingredients) {
        if (ingredient.assumed === true)
            continue;
        const amount = amountOf(ingredient, items, foods);
        if ("reason" in amount) {
            blockers.push({ ingredient, reason: amount.reason });
            continue;
        }
        const { food, servings } = amount;
        total = {
            kcal: total.kcal + food.perServing.kcal * servings,
            proteinG: total.proteinG + food.perServing.proteinG * servings,
            carbsG: total.carbsG + food.perServing.carbsG * servings,
            fatG: total.fatG + food.perServing.fatG * servings,
        };
        counted++;
    }
    // Nothing was added up, so there is no computed value, and nothing for the person to fix.
    if (counted === 0 && blockers.length === 0)
        return { kind: "blocked", blockers, servingsMissing: false };
    const servingsMissing = recipe.servings === undefined;
    if (blockers.length > 0 || recipe.servings === undefined)
        return { kind: "blocked", blockers, servingsMissing };
    return {
        kind: "complete",
        perServing: scaleNutrition({ kcal: kcal(total.kcal), proteinG: grams(total.proteinG), carbsG: grams(total.carbsG), fatG: grams(total.fatG) }, 1 / recipe.servings),
    };
}
/** Entered `source` first, then a complete computed value, then entered `estimate`. */
export function shownNutrition(recipe, items, foods) {
    const entered = recipe.nutrition;
    if (entered?.kind === "source")
        return { from: "source", perServing: entered.perServing };
    const computed = computeNutrition(recipe, items, foods);
    if (computed.kind === "complete")
        return { from: "computed", perServing: computed.perServing };
    if (entered !== undefined)
        return { from: "estimate", perServing: entered.perServing };
    return { from: "none", blockers: computed.blockers, servingsMissing: computed.servingsMissing };
}
