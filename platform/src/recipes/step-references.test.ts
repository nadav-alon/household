import { test } from "node:test";
import assert from "node:assert/strict";
import { parseStep } from "./step-references.ts";

test("parseStep splits a Step into text and the three kinds of reference", () => {
  const parts = parseStep("Mix {flour}, add {sugar: 1/2} and {salt: 60 g} well");
  assert.deepEqual(
    parts.map((part) => (part.kind === "text" ? part.text : part.reference)),
    [
      "Mix ",
      { name: "flour", use: { kind: "all" } },
      ", add ",
      { name: "sugar", use: { kind: "share", numerator: 1, denominator: 2 } },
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
