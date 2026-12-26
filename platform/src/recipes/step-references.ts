import { INGREDIENT_UNITS, type IngredientUnit } from "./recipe.ts";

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
