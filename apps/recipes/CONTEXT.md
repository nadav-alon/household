# Recipes

An offline-capable PWA for deciding what to cook from what the home catalogue says is at home; the
Household's recipe book sits behind that. The second app on the data platform
([nadav-alon/data-platform](https://github.com/nadav-alon/data-platform)), sharing the catalogue's
Household. Platform terms (Household, Member, Owner, Item, State, State history, Soft delete, Recipe,
Ingredient, Unlinked Ingredient, Bought, Wanted Recipe) are defined in the platform's
[`CONTEXT.md`](../../platform/CONTEXT.md) and used here unchanged.

## Language

**Catalogue**:
The home catalogue app, and the record it keeps of every Item the Household has and its State. The
only source this app trusts for what is at home. Items are created there, never here.
_Avoid_: pantry, inventory, stock

**Prep Step**:
A preparation instruction done before cooking starts ("slice the onions", "marinate 2h").
_Avoid_: mise en place

**Step**:
A cooking instruction, in order, after any Prep Steps.
_Avoid_: instruction, direction

**Servings**:
How many portions a Recipe makes as written.
_Avoid_: yield, portions

**Linked Ingredient**:
An Ingredient pointing at an Item, so the Item's State speaks for it.

**Assumed Ingredient**:
An Ingredient someone has explicitly marked as always at hand (water). It has no Item, is never
checked and never Missing. Only marked Ingredients are Assumed; being Unlinked alone never makes one.

### Makeability

**Missing**:
An Ingredient that is not Assumed and is Unlinked, linked to an Item at `out`, or linked to an Item
the Catalogue has soft-deleted (shown as such, so it can be relinked). The exception is Bought: an
Unlinked Ingredient that is Bought, on a Wanted Recipe, is not Missing. An Item at `running low`
counts as at home, and the Recipe shows that Ingredient flagged.
_Avoid_: needed, out (for the Ingredient)

**Makeable**:
A Recipe with no Missing Ingredient.
_Avoid_: can make, available

**Almost makeable**:
A Recipe with one or two Missing Ingredients, ranked by how few.

### Cooking

**Cook mode**:
The screen that walks one Recipe through its stages while it is being cooked, with the screen held awake
where the browser allows. It changes nothing in the Catalogue, and nothing in the Recipe except that Done un-Wants a Wanted one.
_Avoid_: cooking view, wizard

**Stage**:
One of cook mode's three parts, in order: Gather (the Ingredients), Prep (the Prep Steps) and Cook (the
Steps). A Recipe with no Ingredients or no Prep Steps skips that stage.
_Avoid_: phase, page

**Tick**:
A mark that an Ingredient or step has been done in cook mode. Ticks belong to this phone alone, not the
Household, and are forgotten when the Recipe's Ingredients or steps are edited, or on Start over or Done.
Not the Bought flag, which is the Household's and lives on the Recipe.
_Avoid_: check, done (for the mark)

### Nutrition

**Computed Nutrition**:
A Recipe's Nutrition per Serving added up from its Ingredients' linked Items' Foods: g and kg through the
Food's grams per Serving, tbsp through its grams per tablespoon and then grams per Serving, tsp as a third
of a tbsp, ml and l through its ml per Serving or, without one, as 15 ml to a tbsp, a piece as one Serving;
cup and an Ingredient with no quantity do not convert. Whole-Recipe totals divide by Servings. It exists only when
every Ingredient converts; otherwise the Recipe lists the blocking Ingredients. A Recipe shows its entered
`source` Nutrition first, then a complete Computed Nutrition, then its entered `estimate`.
