import { test } from "node:test";
import assert from "node:assert/strict";
import { recipeSchema, type Ingredient } from "./recipe.ts";
import { formatAmount, formatQuantity, ingredientFraction, ingredientUses, parseStep, referenceAmount, share, stepReferenceProblems } from "./step-references.ts";

test("parseStep splits a Step into text and the three kinds of reference", () => {
  const parts = parseStep("Mix {flour}, add {sugar: 1/2} and {salt: 60 g} well");
  assert.deepEqual(
    parts.map((part) => (part.kind === "text" ? part.text : part.reference)),
    [
      "Mix ",
      { name: "flour", use: { kind: "all" } },
      ", add ",
      { name: "sugar", use: { kind: "share", share: share(1, 2) } },
      " and ",
      { name: "salt", use: { kind: "exact", quantity: 60, unit: "g" } },
      " well",
    ],
  );
});

test("parseStep keeps text that is not a valid reference as plain text", () => {
  for (const step of ["{}", "{ }", "{flour: lots}", "{flour: 3/2}", "{flour: 0/2}", "{flour: 5 parsecs}", "{flour", "plain"]) {
    const parts = parseStep(step);
    assert.equal(parts.every((part) => part.kind === "text"), true, step);
    assert.equal(parts.map((part) => (part.kind === "text" ? part.text : part.source)).join(""), step);
  }
});

const flour = { name: "flour", quantity: 120, unit: "g" } as const;
const salt = { name: "salt" };

test("referenceAmount works out all, a share and an exact amount", () => {
  assert.deepEqual(referenceAmount(flour, { kind: "all" }), flour);
  assert.deepEqual(referenceAmount(flour, { kind: "share", share: share(1, 2) }), { ...flour, quantity: 60 });
  assert.deepEqual(referenceAmount(flour, { kind: "exact", quantity: 0.03, unit: "kg" }), { ...flour, quantity: 30 });
});

test("referenceAmount converts only between units of the same kind", () => {
  const oil = { name: "oil", quantity: 2, unit: "tbsp" } as const;
  assert.deepEqual(referenceAmount(oil, { kind: "exact", quantity: 3, unit: "tsp" }), { ...oil, quantity: 1 });
  assert.equal(referenceAmount(flour, { kind: "exact", quantity: 1, unit: "ml" }), undefined);
  assert.equal(referenceAmount(oil, { kind: "exact", quantity: 1, unit: "cup" }), undefined);
});

test("an Ingredient with no quantity gives its name alone", () => {
  assert.deepEqual(referenceAmount(salt, { kind: "share", share: share(1, 2) }), { name: "salt" });
  assert.equal(formatAmount({ name: "salt" }), "salt");
});

test("formatAmount rounds to whole grams and shows spoons as fractions", () => {
  const third = referenceAmount({ name: "flour", quantity: 100, unit: "g" }, { kind: "share", share: share(1, 3) });
  assert.equal(third && formatAmount(third), "33 g flour");
  const half = referenceAmount({ name: "salt", quantity: 1, unit: "tsp" }, { kind: "share", share: share(1, 2) });
  assert.equal(half && formatAmount(half), "½ tsp salt");
  assert.equal(formatAmount({ name: "salt", quantity: 1 / 3, unit: "tsp" }), "⅓ tsp salt");
  assert.equal(formatAmount({ name: "salt", quantity: 1.25, unit: "tsp" }), "1¼ tsp salt");
  assert.equal(formatAmount({ name: "egg", quantity: 2 }), "2 egg");
});

test("formatAmount writes less than 1 kg or l in grams or ml, and never reads 0 for a positive amount", () => {
  const salt = { name: "salt", quantity: 1, unit: "kg" } as const;
  const some = referenceAmount(salt, { kind: "exact", quantity: 4, unit: "g" });
  assert.equal(some && formatAmount(some), "4 g salt");
  assert.equal(formatAmount({ name: "flour", quantity: 1 / 3, unit: "kg" }), "333 g flour");
  assert.equal(formatAmount({ name: "milk", quantity: 0.25, unit: "l" }), "250 ml milk");
  assert.equal(formatAmount({ name: "flour", quantity: 1.5, unit: "kg" }), "1.5 kg flour");
  assert.equal(formatAmount({ name: "saffron", quantity: 0.25, unit: "g" }), "¼ g saffron");
  assert.equal(formatAmount({ name: "saffron", quantity: 0.01, unit: "tsp" }), "0.01 tsp saffron");
});

test("formatAmount writes cups and pieces in the plural above 1", () => {
  assert.equal(formatAmount({ name: "flour", quantity: 2, unit: "cup" }), "2 cups flour");
  assert.equal(formatAmount({ name: "egg", quantity: 3, unit: "piece" }), "3 pieces egg");
  assert.equal(formatAmount({ name: "flour", quantity: 1, unit: "cup" }), "1 cup flour");
  assert.equal(formatAmount({ name: "flour", quantity: 0.5, unit: "cup" }), "½ cup flour");
  assert.equal(formatAmount({ name: "oil", quantity: 2, unit: "tbsp" }), "2 tbsp oil");
});

test("formatQuantity gives an amount without the name", () => {
  assert.equal(formatQuantity(flour), "120 g");
  assert.equal(formatQuantity({ quantity: 0.5, unit: "tsp" }), "½ tsp");
  assert.equal(formatQuantity({}), undefined);
});

test("formatQuantity shows eighths as fractions", () => {
  assert.equal(formatQuantity({ quantity: 1 / 8, unit: "tsp" }), "⅛ tsp");
  assert.equal(formatQuantity({ quantity: 1.375, unit: "tsp" }), "1⅜ tsp");
});

test("a bare number is an exact amount of an Ingredient counted without a unit", () => {
  const egg = { name: "egg", quantity: 2 };
  assert.deepEqual(stepReferenceProblems({ ingredients: [egg], prepSteps: [], steps: ["Beat {egg: 1}", "Add {egg: 1}"] }), []);
  assert.equal(referenceAmount(egg, { kind: "exact", quantity: 1, unit: "piece" }), undefined);
  assert.equal(referenceAmount(flour, { kind: "exact", quantity: 60 }), undefined);
  assert.deepEqual(parseStep("{egg: 0}").map((part) => part.kind), ["text"]);
});

test("a reference links to an Ingredient's name without its surrounding spaces", () => {
  const padded = [{ name: "flour ", quantity: 120, unit: "g" as const }];
  assert.deepEqual(problems(["Mix {flour }"], padded), []);
  const recipe = { ingredients: padded, prepSteps: [], steps: ["Mix {flour}"] };
  assert.deepEqual(ingredientUses(recipe, 0).map((use) => use.amount && formatAmount(use.amount)), ["120 g flour"]);
  assert.deepEqual(problems(["{flour}"], [...padded, { name: "flour" }]), [{ kind: "shared-name", name: "flour" }]);
});

test("ingredientUses keeps a use in a unit of another kind, without an amount", () => {
  const recipe = { ingredients: [flour], prepSteps: [], steps: ["{flour: 1 ml}", "{flour: 1/2}"] };
  assert.deepEqual(
    ingredientUses(recipe, 0).map((use) => [use.place.position, use.amount?.quantity]),
    [[0, undefined], [1, 60]],
  );
});

test("stepReferenceProblems skips the add-up check for an Ingredient whose total is unknown", () => {
  assert.deepEqual(problems(["{flour: 1 ml} {salt}"]).map((problem) => problem.kind), ["unit-of-another-kind"]);
  assert.deepEqual(problems(["{flour: 1 ml} {flour: 1/2} {salt}"]).map((problem) => problem.kind), ["unit-of-another-kind"]);
});

test("ingredientFraction refuses what is not a fraction of an Ingredient", () => {
  assert.equal(ingredientFraction(1.5), 1.5);
  assert.throws(() => ingredientFraction(-0.5), /-0\.5/);
  assert.throws(() => ingredientFraction(Number.NaN), /NaN/);
});

test("share refuses what is not a share of an Ingredient", () => {
  for (const [numerator, denominator] of [[3, 0], [0, 2], [3, 2], [0.5, 1]] as const) {
    assert.throws(() => share(numerator, denominator), /Share must be/);
  }
});

test("ingredientUses lists every use of one Ingredient in order with its amount", () => {
  const recipe = {
    ingredients: [{ name: "flour", quantity: 120, unit: "g" as const }, { name: "salt" }],
    prepSteps: ["Sift {flour: 1/4}"],
    steps: ["Add {salt}", "Fold in {flour: 1/2} and {flour: 30 g}, then a loose flour dusting"],
  };
  assert.deepEqual(
    ingredientUses(recipe, 0).map((use) => [use.place.list, use.place.position, use.amount?.quantity]),
    [["prepSteps", 0, 30], ["steps", 1, 60], ["steps", 1, 30]],
  );
  assert.deepEqual(ingredientUses(recipe, 1).map((use) => use.amount && formatAmount(use.amount)), ["salt"]);
  assert.deepEqual(ingredientUses(recipe, 5), []);
});

test("ingredientUses gives nothing for a name two Ingredients share", () => {
  const recipe = { ingredients: [{ name: "oil" }, { name: "oil" }], prepSteps: [], steps: ["Heat {oil}"] };
  assert.deepEqual(ingredientUses(recipe, 0), []);
});

const flourAndSalt = [{ name: "flour", quantity: 120, unit: "g" as const }, { name: "salt" }];
const problems = (steps: string[], ingredients: Ingredient[] = flourAndSalt, prepSteps: string[] = []) =>
  stepReferenceProblems({ ingredients, prepSteps, steps });

test("stepReferenceProblems is empty when every Ingredient is used and shares add up", () => {
  assert.deepEqual(problems(["Mix {flour: 1/3}", "Add {flour: 80 g} and {salt}"]), []);
  assert.deepEqual(problems(["{flour} {salt}"]), []);
});

test("stepReferenceProblems names an Ingredient never referred to, even one with no quantity", () => {
  assert.deepEqual(problems(["Mix {flour}"]), [{ kind: "never-referred", name: "salt" }]);
  assert.deepEqual(problems(["Mix flour and salt"]).map((problem) => problem.name), ["flour", "salt"]);
});

test("stepReferenceProblems flags shares that do not add up, in exact shares", () => {
  assert.deepEqual(problems(["{flour: 1/2} {salt}"]), [{ kind: "shares-do-not-add-up", name: "flour", total: 0.5 }]);
  assert.deepEqual(problems(["{flour: 1/2}", "{flour: 1/2} {flour: 1/4} {salt}"]).map((problem) => problem.kind), ["shares-do-not-add-up"]);
  assert.deepEqual(problems(["{flour: 1/3}", "{flour: 1/3}", "{flour: 1/3} {salt}"]), []);
});

test("stepReferenceProblems flags an unknown name, with where it is", () => {
  assert.deepEqual(problems(["{flour} {salt}"], flourAndSalt, ["Chop {onion}"]), [
    { kind: "unknown-name", name: "onion", place: { list: "prepSteps", position: 0 } },
  ]);
});

test("stepReferenceProblems flags a name two Ingredients share, once, and does not also call it unreferred", () => {
  const oils = [{ name: "oil" }, { name: "oil" }];
  assert.deepEqual(problems(["Heat {oil}"], oils), [{ kind: "shared-name", name: "oil" }]);
  assert.deepEqual(problems(["Heat"], oils), [{ kind: "shared-name", name: "oil" }]);
});

test("stepReferenceProblems flags an exact amount in a unit of another kind and leaves it out of the sum", () => {
  assert.deepEqual(problems(["{flour: 2 tsp} {flour} {salt}"]), [
    { kind: "unit-of-another-kind", name: "flour", place: { list: "steps", position: 0 } },
  ]);
});

test("a Recipe whose Steps are plain text, or carry problems, still parses against the Recipe schema", () => {
  const base = { title: "Bread", ingredients: [{ name: "flour", quantity: 120, unit: "g" }] };
  assert.ok(recipeSchema.safeParse({ ...base, prepSteps: ["Sift the flour"], steps: ["Bake"] }).success);
  assert.ok(recipeSchema.safeParse({ ...base, prepSteps: [], steps: ["{flour: 1/9} {onion} {flour: 2 ml}"] }).success);
});
