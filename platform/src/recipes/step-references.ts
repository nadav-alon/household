import { INGREDIENT_UNITS, type Ingredient, type IngredientUnit, type Recipe } from "./recipe.ts";

declare const shareBrand: unique symbol;

/** A share of an Ingredient, as written: a fraction above 0 and at most the whole. */
export type Share = { readonly numerator: number; readonly denominator: number; readonly [shareBrand]: true };

export function isShare(value: { readonly numerator: number; readonly denominator: number }): value is Share {
  const { numerator, denominator } = value;
  return Number.isInteger(numerator) && Number.isInteger(denominator) && numerator > 0 && numerator <= denominator;
}

export function share(numerator: number, denominator: number): Share {
  const value = { numerator, denominator };
  if (!isShare(value)) {
    throw new Error(`Share must be above 0 and at most the whole, got ${numerator}/${denominator}`);
  }
  return value;
}

/** How much of an Ingredient a reference uses: all of it, a share of it, or an exact amount. */
export type ReferenceUse =
  | { readonly kind: "all" }
  | { readonly kind: "share"; readonly share: Share }
  | { readonly kind: "exact"; readonly quantity: number; readonly unit?: IngredientUnit };

/**
 * A reference to the Ingredient `name`, as written in a Step: `{name}`, `{name: 1/2}` or `{name: 60 g}`.
 * An exact amount of an Ingredient counted without a unit is a bare number: `{egg: 1}`.
 */
export interface StepReference {
  readonly name: string;
  readonly use: ReferenceUse;
}

/** A piece of a Step: plain text, or a reference. */
export type StepPart =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "reference"; readonly reference: StepReference; readonly source: string };

const REFERENCE = /\{([^{}:]*)(?::([^{}]*))?\}/g;
const SHARE = /^(\d+)\s*\/\s*(\d+)$/;
const EXACT = /^(\d+(?:\.\d+)?)(?:\s*([a-z]+))?$/;

function parseUse(raw: string | undefined): ReferenceUse | undefined {
  if (raw === undefined) return { kind: "all" };
  const text = raw.trim();
  const fraction = SHARE.exec(text);
  if (fraction !== null) {
    const written = { numerator: Number(fraction[1]), denominator: Number(fraction[2]) };
    return isShare(written) ? { kind: "share", share: written } : undefined;
  }
  const exact = EXACT.exec(text);
  if (exact !== null) {
    const quantity = Number(exact[1]);
    const unit = INGREDIENT_UNITS.find((candidate) => candidate === exact[2]);
    if (quantity <= 0) return undefined;
    if (exact[2] === undefined) return { kind: "exact", quantity };
    if (unit !== undefined) return { kind: "exact", quantity, unit };
  }
  return undefined;
}

/** Splits a Step into plain text and references; markup that is not a valid reference stays plain text. */
export function parseStep(step: string): StepPart[] {
  const parts: StepPart[] = [];
  let plain = "";
  let last = 0;
  const appendPlain = (end: number) => {
    plain += step.slice(last, end);
  };
  for (const match of step.matchAll(REFERENCE)) {
    const name = match[1]?.trim() ?? "";
    const use = name === "" ? undefined : parseUse(match[2]);
    appendPlain(match.index);
    last = match.index + match[0].length;
    if (use === undefined) {
      plain += match[0];
      continue;
    }
    if (plain !== "") parts.push({ kind: "text", text: plain });
    plain = "";
    parts.push({ kind: "reference", reference: { name, use }, source: match[0] });
  }
  appendPlain(step.length);
  if (plain !== "") parts.push({ kind: "text", text: plain });
  return parts;
}

/** Units of one kind convert between each other, in the factor to the kind's base unit. */
const UNIT_KINDS: Readonly<Record<IngredientUnit, { readonly kind: string; readonly factor: number }>> = {
  g: { kind: "mass", factor: 1 },
  kg: { kind: "mass", factor: 1000 },
  ml: { kind: "volume", factor: 1 },
  l: { kind: "volume", factor: 1000 },
  tsp: { kind: "spoon", factor: 1 },
  tbsp: { kind: "spoon", factor: 3 },
  cup: { kind: "cup", factor: 1 },
  piece: { kind: "piece", factor: 1 },
};

/** Whether two units measure the same kind of thing, so one converts to the other. */
export function sameKind(a: IngredientUnit, b: IngredientUnit): boolean {
  return UNIT_KINDS[a].kind === UNIT_KINDS[b].kind;
}

/** What a reference amounts to: the Ingredient's name, and its amount when it has a quantity. */
export interface ReferenceAmount {
  readonly name: string;
  readonly quantity?: number;
  readonly unit?: IngredientUnit;
}

/**
 * The amount a reference uses of `ingredient`: all of it, a share of it, or an exact amount converted
 * to the Ingredient's unit. An Ingredient with no quantity gives its name alone. `undefined` for an
 * exact amount in a unit of another kind.
 */
export function referenceAmount(ingredient: Ingredient, use: ReferenceUse): ReferenceAmount | undefined {
  const { quantity, unit } = ingredient;
  const name = linkName(ingredient);
  if (quantity === undefined) return { name };
  const amount = (value: number): ReferenceAmount => (unit === undefined ? { name, quantity: value } : { name, quantity: value, unit });
  switch (use.kind) {
    case "all":
      return amount(quantity);
    case "share":
      return amount((quantity * use.share.numerator) / use.share.denominator);
    case "exact": {
      if (unit === undefined || use.unit === undefined) return unit === use.unit ? amount(use.quantity) : undefined;
      if (!sameKind(unit, use.unit)) return undefined;
      return amount((use.quantity * UNIT_KINDS[use.unit].factor) / UNIT_KINDS[unit].factor);
    }
  }
}

const FRACTIONS: ReadonlyArray<readonly [number, string]> = [
  [1 / 8, "⅛"],
  [1 / 4, "¼"],
  [1 / 3, "⅓"],
  [3 / 8, "⅜"],
  [1 / 2, "½"],
  [5 / 8, "⅝"],
  [2 / 3, "⅔"],
  [3 / 4, "¾"],
  [7 / 8, "⅞"],
];

function formatCount(value: number): string {
  // Too small for any fraction or two decimals: one significant figure, so it never reads 0.
  if (value < 0.02) return String(Number(value.toPrecision(1)));
  const whole = Math.floor(value);
  const rest = value - whole;
  if (rest < 0.02) return String(whole);
  if (rest > 0.98) return String(whole + 1);
  const fraction = FRACTIONS.find(([size]) => Math.abs(size - rest) < 0.02);
  if (fraction !== undefined) return `${whole === 0 ? "" : whole}${fraction[1]}`;
  return String(Math.round(value * 100) / 100);
}

/** Whole grams and ml; a fraction of one only where the whole number would read 0. */
function formatWhole(value: number): string {
  const whole = Math.round(value);
  return whole === 0 ? formatCount(value) : String(whole);
}

/** A unit as written after `quantity`: cups and pieces are plural once the quantity reads above 1. */
function unitText(unit: IngredientUnit, quantity: number): string {
  if ((unit !== "cup" && unit !== "piece") || quantity < 1.02) return unit;
  return `${unit}s`;
}

/**
 * An amount's quantity and unit as shown, without the name: whole grams and ml (kg and l below 1 are
 * written in them), spoons, cups and pieces as ½, ⅓, ¼. `undefined` when there is no quantity.
 */
export function formatQuantity({ quantity, unit }: Pick<ReferenceAmount, "quantity" | "unit">): string | undefined {
  if (quantity === undefined) return undefined;
  if (unit === undefined) return formatCount(quantity);
  if (unit === "g" || unit === "ml") return `${formatWhole(quantity)} ${unit}`;
  if (unit === "kg" || unit === "l") {
    if (quantity >= 1) return `${Math.round(quantity * 100) / 100} ${unit}`;
    return `${formatWhole(quantity * UNIT_KINDS[unit].factor)} ${unit === "kg" ? "g" : "ml"}`;
  }
  return `${formatCount(quantity)} ${unitText(unit, quantity)}`;
}

/** An amount as shown, its quantity before the name; the name alone when there is no quantity. */
export function formatAmount(amount: ReferenceAmount): string {
  const quantity = formatQuantity(amount);
  return quantity === undefined ? amount.name : `${quantity} ${amount.name}`;
}

/** Where a reference sits: the Recipe's Prep Steps or Steps, and the position in that list. */
export interface StepPlace {
  readonly list: "prepSteps" | "steps";
  readonly position: number;
}

/**
 * One use of an Ingredient: where, as written, and the amount it works out to; no amount for an exact
 * amount in a unit of another kind.
 */
export interface IngredientUse {
  readonly place: StepPlace;
  readonly use: ReferenceUse;
  readonly amount?: ReferenceAmount;
}

interface PlacedReference extends StepPlace {
  readonly reference: StepReference;
}

/** Every reference in the Recipe, Prep Steps first, in reading order. */
function referencesOf(recipe: Pick<Recipe, "prepSteps" | "steps">): PlacedReference[] {
  const placed: PlacedReference[] = [];
  for (const list of ["prepSteps", "steps"] as const) {
    recipe[list].forEach((step, position) => {
      for (const part of parseStep(step)) {
        if (part.kind === "reference") placed.push({ list, position, reference: part.reference });
      }
    });
  }
  return placed;
}

/** The name a reference links to: an Ingredient's, without surrounding spaces. */
function linkName(ingredient: Ingredient): string {
  return ingredient.name.trim();
}

/** The Ingredients of the Recipe that `name` names; one means it can be referred to. */
function namedIngredients(recipe: Pick<Recipe, "ingredients">, name: string): Ingredient[] {
  return recipe.ingredients.filter((ingredient) => linkName(ingredient) === name);
}

/**
 * Every use of the Recipe's Ingredient at `position`, in order, Prep Steps first, with its amount. An
 * Ingredient whose name another shares cannot be referred to, so it has no uses.
 */
export function ingredientUses(recipe: Pick<Recipe, "ingredients" | "prepSteps" | "steps">, position: number): IngredientUse[] {
  const ingredient = recipe.ingredients[position];
  if (ingredient === undefined || namedIngredients(recipe, linkName(ingredient)).length !== 1) return [];
  const uses: IngredientUse[] = [];
  for (const { list, position: at, reference } of referencesOf(recipe)) {
    if (reference.name !== linkName(ingredient)) continue;
    const amount = referenceAmount(ingredient, reference.use);
    const place = { list, position: at };
    uses.push(amount === undefined ? { place, use: reference.use } : { place, use: reference.use, amount });
  }
  return uses;
}

declare const ingredientFractionBrand: unique symbol;

/** A fraction of a whole Ingredient, as a total of shares: 1 is all of it, and it can be more. */
export type IngredientFraction = number & { readonly [ingredientFractionBrand]: true };

export function isIngredientFraction(value: number): value is IngredientFraction {
  return value >= 0;
}

export function ingredientFraction(value: number): IngredientFraction {
  if (!isIngredientFraction(value)) {
    throw new Error(`IngredientFraction must be at least 0, got ${value}`);
  }
  return value;
}

/** What is wrong with a Recipe's references; `name` is the Ingredient's or the reference's name. */
export type StepReferenceProblem =
  | { readonly kind: "never-referred"; readonly name: string }
  | { readonly kind: "shares-do-not-add-up"; readonly name: string; readonly total: IngredientFraction }
  | { readonly kind: "unknown-name"; readonly name: string; readonly place: StepPlace }
  | { readonly kind: "shared-name"; readonly name: string }
  | { readonly kind: "unit-of-another-kind"; readonly name: string; readonly place: StepPlace };

const WHOLE_TOLERANCE = 1e-9;

/**
 * The Recipe's reference problems: an Ingredient never referred to, shares that do not add up to the
 * whole (exact shares, so display rounding never triggers it; an Ingredient with no quantity skips
 * it, as does one with an exact amount in a unit of another kind, whose total is unknown), a reference
 * to a name no Ingredient has, a name two Ingredients share, and an exact amount in a unit of another
 * kind. This is separate from the Recipe schema, which accepts any Step text.
 */
export function stepReferenceProblems(recipe: Pick<Recipe, "ingredients" | "prepSteps" | "steps">): StepReferenceProblem[] {
  const problems: StepReferenceProblem[] = [];
  const sharedNames = new Set<string>();
  for (const name of recipe.ingredients.map(linkName)) {
    if (namedIngredients(recipe, name).length > 1 && !sharedNames.has(name)) {
      sharedNames.add(name);
      problems.push({ kind: "shared-name", name });
    }
  }
  const referred = new Set<string>();
  const unconvertible = new Set<string>();
  const shares = new Map<string, number>();
  for (const { list, position, reference } of referencesOf(recipe)) {
    const place = { list, position };
    const named = namedIngredients(recipe, reference.name);
    if (named.length === 0) {
      problems.push({ kind: "unknown-name", name: reference.name, place });
      continue;
    }
    const ingredient = named[0];
    if (named.length > 1 || ingredient === undefined) continue;
    referred.add(reference.name);
    const amount = referenceAmount(ingredient, reference.use);
    if (amount === undefined) {
      unconvertible.add(reference.name);
      problems.push({ kind: "unit-of-another-kind", name: reference.name, place });
    } else if (ingredient.quantity !== undefined && amount.quantity !== undefined) {
      shares.set(reference.name, (shares.get(reference.name) ?? 0) + amount.quantity / ingredient.quantity);
    }
  }
  for (const ingredient of recipe.ingredients) {
    const name = linkName(ingredient);
    if (sharedNames.has(name)) continue;
    const total = shares.get(name) ?? 0;
    if (!referred.has(name)) {
      problems.push({ kind: "never-referred", name });
    } else if (ingredient.quantity !== undefined && !unconvertible.has(name) && Math.abs(total - 1) > WHOLE_TOLERANCE) {
      problems.push({ kind: "shares-do-not-add-up", name, total: ingredientFraction(total) });
    }
  }
  return problems;
}
