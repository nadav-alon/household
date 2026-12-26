import { INGREDIENT_UNITS, type Ingredient, type IngredientUnit } from "./recipe.ts";

/** How much of an Ingredient a reference uses: all of it, a share of it, or an exact amount. */
export type ReferenceUse =
  | { readonly kind: "all" }
  | { readonly kind: "share"; readonly numerator: number; readonly denominator: number }
  | { readonly kind: "exact"; readonly quantity: number; readonly unit: IngredientUnit };

/** A reference to the Ingredient `name`, as written in a Step: `{name}`, `{name: 1/2}` or `{name: 60 g}`. */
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
const EXACT = /^(\d+(?:\.\d+)?)\s*([a-z]+)$/;

function parseUse(raw: string | undefined): ReferenceUse | undefined {
  if (raw === undefined) return { kind: "all" };
  const text = raw.trim();
  const share = SHARE.exec(text);
  if (share !== null) {
    const numerator = Number(share[1]);
    const denominator = Number(share[2]);
    if (numerator > 0 && numerator <= denominator) return { kind: "share", numerator, denominator };
    return undefined;
  }
  const exact = EXACT.exec(text);
  if (exact !== null) {
    const quantity = Number(exact[1]);
    const unit = INGREDIENT_UNITS.find((candidate) => candidate === exact[2]);
    if (quantity > 0 && unit !== undefined) return { kind: "exact", quantity, unit };
  }
  return undefined;
}

/** Splits a Step into plain text and references; markup that is not a valid reference stays plain text. */
export function parseStep(step: string): StepPart[] {
  const parts: StepPart[] = [];
  let plain = "";
  let last = 0;
  const flush = (end: number) => {
    plain += step.slice(last, end);
  };
  for (const match of step.matchAll(REFERENCE)) {
    const name = match[1]?.trim() ?? "";
    const use = name === "" ? undefined : parseUse(match[2]);
    flush(match.index);
    last = match.index + match[0].length;
    if (use === undefined) {
      plain += match[0];
      continue;
    }
    if (plain !== "") parts.push({ kind: "text", text: plain });
    plain = "";
    parts.push({ kind: "reference", reference: { name, use }, source: match[0] });
  }
  flush(step.length);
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
  const { name, quantity, unit } = ingredient;
  if (quantity === undefined) return { name };
  const amount = (value: number): ReferenceAmount => (unit === undefined ? { name, quantity: value } : { name, quantity: value, unit });
  switch (use.kind) {
    case "all":
      return amount(quantity);
    case "share":
      return amount((quantity * use.numerator) / use.denominator);
    case "exact": {
      if (unit === undefined || !sameKind(unit, use.unit)) return undefined;
      return amount((use.quantity * UNIT_KINDS[use.unit].factor) / UNIT_KINDS[unit].factor);
    }
  }
}

const FRACTIONS: ReadonlyArray<readonly [number, string]> = [
  [1 / 4, "¼"],
  [1 / 3, "⅓"],
  [1 / 2, "½"],
  [2 / 3, "⅔"],
  [3 / 4, "¾"],
];

function formatCount(value: number): string {
  const whole = Math.floor(value);
  const rest = value - whole;
  if (rest < 0.02) return String(whole);
  if (rest > 0.98) return String(whole + 1);
  const fraction = FRACTIONS.find(([size]) => Math.abs(size - rest) < 0.02);
  if (fraction !== undefined) return `${whole === 0 ? "" : whole}${fraction[1]}`;
  return String(Math.round(value * 100) / 100);
}

/** An amount as shown: whole grams and ml, spoons, cups and pieces as ½, ⅓, ¼; the name alone when there is no quantity. */
export function formatAmount(amount: ReferenceAmount): string {
  const { name, quantity, unit } = amount;
  if (quantity === undefined) return name;
  if (unit === undefined) return `${formatCount(quantity)} ${name}`;
  if (unit === "g" || unit === "ml") return `${Math.round(quantity)} ${unit} ${name}`;
  if (unit === "kg" || unit === "l") return `${Math.round(quantity * 100) / 100} ${unit} ${name}`;
  return `${formatCount(quantity)} ${unit} ${name}`;
}
