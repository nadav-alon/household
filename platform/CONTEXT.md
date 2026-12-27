# Data Platform

One Firebase store that side-project PWAs share. This repo owns the zod schemas and the Firestore
security rules for every app's collections, plus the `data-platform/client` helpers (Firebase setup,
sign-in, the membership gate; see `docs/client.md`) and the `data-platform/local` kit; apps pin it as
a git tag dependency and each Household deploys the rules to its own Firebase project. Decided on
[Data platform shape](https://github.com/nadav-alon/side-projects-manager/issues/917) and [Auth model](https://github.com/nadav-alon/side-projects-manager/issues/919).

## Language

### Instances

**Household**:
One Firebase project and everything stored in it. The unit of forking: a new household creates its
own project and deploys this repo's rules to it. The one group of people sharing the apps: one Owner
and any number of Members, shared by the home catalogue, recipes and nutrition.
_Avoid_: tenant, workspace, instance

**Member**:
A person who belongs to the Household and can read and write its data, recorded as `members/{uid}`,
including which Invites are pending (the catalogue's Members screen shows them only to the Owner).
Only the Owner can remove a Member. Listed by email.
_Avoid_: user (for the gated role), account

**Owner**:
The Member who claimed the Household and manages its Members. Same data access as any Member, and
the only one who creates or revokes Invites. Immutable once claimed.
_Avoid_: admin

**Invite**:
The Owner's standing offer of Membership to one Google email, recorded as `invites/{email}`
(lowercased) and spent when that person joins, or revoked by the Owner. Single-use, no expiry.
_Avoid_: invitation, pending member

### Ownership

**Core**:
Entities more than one app reads or writes, owned by the platform rather than any app
(`src/core/`). Today: Item identity, State and State history.
_Avoid_: shared, common

**Promotion**:
Moving an app-owned entity from `src/<app>/` into Core once a second app needs it. Collection
names are un-prefixed from day one, so promotion moves code, never data.

### Core entities

**Item**:
A generic product, not a brand, with an optional brand note; any number of barcodes may point at it.
In the catalogue it has one Category, one Necessity, one State, and a Shop that comes from its
Category, overridable per Item.

**State**:
How much of an Item the Household has: `enough` / `running low` / `out`. Set manually only.
_Avoid_: have / almost gone / need, stock level

**State history**:
Every State change, timestamped by the server, append-only.

### Catalogue entities

**Shop**:
A kind of place a CatalogueItem is bought at (pharmacy, grocery), not a specific store; see **Store**.
Has any number of Stores.
_Avoid_: supermarket

**Shop for Recipe Ingredients**:
The one Shop the Household buys the Ingredients of its Wanted Recipes at, kept in `meta/settings` (`recipeIngredientShopId`; absent means unset). Any Member sets or clears it. It is not a reference the Shop counts, so the Shop can be soft-deleted while it is set; the client then reports it as unset.

**Category**:
A user-defined, flat grouping of CatalogueItems, carrying the default Shop they're bought at.
_Avoid_: aisle

**Tag**:
A household-defined label for finding CatalogueItems across Categories: many per CatalogueItem,
no Shop. Its name is unique among live Tags, ignoring case and surrounding spaces. A Tag can be
soft-deleted while CatalogueItems still carry it, so it has no reference count.

**Tag name reservation**:
The `tagNames` doc a live Tag holds on its name, so no other live Tag can take it. Created, moved
and released in the same batch as the Tag it belongs to. Unrelated to _claiming_ the Household.
_Avoid_: claim

**Aisle**:
A household-wide label for where in a store an Item sits ("dairy", "frozen"). Managed like a Tag:
created, renamed, soft-deleted and restored, with a name unique among live Aisles, ignoring case and
surrounding spaces. A CatalogueItem carries at most one. Not tied to any Shop or Store, and it can
be soft-deleted while CatalogueItems still carry it, so it has no reference count.

**Aisle name reservation**:
The `aisleNames` doc a live Aisle holds on its name, so no other live Aisle can take it. Created,
moved and released in the same batch as the Aisle it belongs to, as a Tag name reservation is.

**Store**:
A named store under one Shop ("Osher Ad" under "grocery"). Carries its **aisle order**: the Aisles
in the order one walks that store, each at most once. A CatalogueItem never points at a Store.
Branches are not modelled: a second differing branch is another Store with a longer name. Nothing
references a Store, so it has no reference count and doesn't count toward its Shop's.

**CatalogueItem**:
Per-Household catalogue data for a Core Item, keyed by its id: Category, Necessity, any number of
Tags (`tagIds`, empty by default), at most one Aisle (`aisleId`), and an optional Shop override that takes precedence over the
Category's default.

**Recipe**:
A dish the Household cooks, one document with everything embedded: a title, its Ingredients, prep
steps (done before cooking starts) and steps, and optionally servings, a source URL, notes and entered **Recipe Nutrition**. It is a
**Wanted Recipe** when the Household wants to make it. Never versioned, soft-deletable and never
hard-deleted, so its id stays stable and anything that points at it keeps pointing at the same Recipe.
_Avoid_: dish, meal

**Ingredient**:
One line of a Recipe: a display name, optionally the Item it names (`itemId`), a quantity with an optional
unit (a unit needs a quantity), and a prep note. Its quantity belongs to the Recipe alone; the
catalogue never holds quantities. It is _assumed_ when the Recipe takes it for granted
(`assumed`, like salt): an assumed Ingredient never names an Item. An Ingredient that names no Item and is not assumed
is an **Unlinked Ingredient**.
_Avoid_: component

**Ingredient reference**:
Markup in a Recipe's Step or Prep Step naming one of its Ingredients and how much of it is used
there: `{flour}` all of it, `{flour: 1/2}` a **Share**, `{flour: 60 g}` an exact amount. It links by
Ingredient name.
_Avoid_: tag, placeholder

**Share**:
The part of an Ingredient that an **Ingredient reference** uses, as a fraction above 0 and at most
the whole.
_Avoid_: portion

**Unlinked Ingredient**:
An Ingredient of a Recipe that names no Item and is not assumed. It never auto-creates an Item; the Recipe offers creating one in the Catalogue, which links back to it. Only
an Unlinked Ingredient of a Wanted Recipe can be **Bought**.

**Bought**:
A mark that an Unlinked Ingredient of a Wanted Recipe has been bought, ticked on the catalogue's
Shopping list; it counts as at home in recipes and is no longer a Recipe row in the catalogue. Set
when ticked, cleared by that tick's Undo, and when its Recipe stops being Wanted. Written offline
like a State and synced when the connection returns.
Bought lives on the Recipe, not the Ingredient: `boughtIngredients` maps the bought Ingredient's name to `true`, so reordering
a Recipe's Ingredients never moves it, and `setIngredientBought` writes it as one field, with no read, so
it works offline. The rules refuse a Bought on a Recipe that is not Wanted, and on the first Ingredient when
it names an Item or is assumed; they cannot loop over a later Ingredient, so the schema, `setIngredientLink`
and the client's callers keep that part. `setRecipeWanted` clears every Bought when it un-Wants. Two
Ingredients with one name are bought together. A `bought` flag stored on an Ingredient by an earlier
version is ignored: it reads as not bought.
_Avoid_: purchased, ticked

**Wanted Recipe**:
A Recipe the Household has marked "want to make" (`wanted`); its Ingredients feed the catalogue's
Shopping list. Stored on the Recipe, so shared by the whole Household, and cleared only by hand, or
by Done in recipes' cook mode: saving an edit never changes it. Clearing it clears every Bought.
_Avoid_: favourite, planned, queued

**Soft delete**:
Marking an Item, CatalogueItem, Category, Shop, Tag, Aisle, Store, Recipe, Food, Log Entry or Water Entry deleted with
`deletedAt` rather than removing it, so its history survives. A record without `deletedAt` is
_live_. A soft-deleted record holds no reference counts. Where a reference is unchecked, it can
still point at one: an Ingredient's `itemId` is not checked, so a Recipe may name a soft-deleted
Item. It is the only way an app deletes: the rules deny hard delete on all eleven, and only the
Firebase console, as admin, can still remove one.
_Avoid_: archive, remove, undelete

**Necessity**:
How essential a CatalogueItem is: `essential` / `important` / `optional`. `optional` means "not
important". It drives Alerts, and whether an `optional` Item is on the Shopping list; an `optional` Item never Alerts in the catalogue.
_Avoid_: priority

### Nutrition entities

**Nutrition**:
The macros of some amount of food: `kcal`, `proteinG`, `carbsG` and `fatG`, each a number of at least 0.
A value shape that other records embed, not a collection of its own; a Food's `perServing` is one, and so is a Recipe's.
_Avoid_: macros (as a noun for the record), nutrients

**Recipe Nutrition**:
The Nutrition of one serving of a Recipe, as entered (`nutrition` on the Recipe: its `perServing` and a
required `kind`), absent when none was entered. `kind` is `source` when the numbers come from the
Recipe's source, or `estimate` when they are a guess, by hand or by an assistant. `estimate` is the same
idea as `estimated` on a Food or Log Entry (a guess rather than a label or source), spelled as a kind
because here the two origins are told apart by one required field rather than a flag; there is no third kind.

**Food**:
A dish or product the Household has saved for the nutrition app that is not a Recipe, one document in
`foods/{id}` shared by every Member: a name, optionally where it is eaten or bought (`place`), the
Nutrition of one serving (`perServing`) with an optional label for it (`servingLabel`, "1 plate"), and
`estimated` when the numbers are a guess rather than a label or source, optionally `itemId`, the
Item it is made from (at most one live Food per Item, held by the claim `itemFoods/{itemId}` written with the link; every live linked Food holds its claim, enforced by the rules),
and `mlPerServing`, the volume in ml of one serving when it is a drink (positive; absent means it is not
one), `gramsPerServing`, the mass in grams of one serving (positive; absent means it is not known), and `gramsPerTbsp`, the mass in grams of one level tablespoon (15 ml) (positive; absent means it is not known; a Log Entry does not copy it, and it does not make the Food a Drink).
Soft-deletable and never
hard-deleted. The Food form chooses only among the Items no other Food has, and the Food list shows the
linked Item. Edited only in the nutrition app.
_Avoid_: meal, item, product (for a Food)

**Item claim**:
The document `itemFoods/{itemId}`, holding only the `foodId` of the one live Food (its holder) linked to that Item. It is written in the same batch as the link, which is what makes "at most one live Food per Item" atomic. Any Member may create it for a Food that links to the Item, and take it over or release it once its holder no longer links (soft-deleted, or relinked elsewhere). Released claims are hard-deleted: bookkeeping, not data.

**Targets**:
A Member's daily nutrition goals: optional `kcal`, `proteinG`, `carbsG` and `fatG`, and a daily
hydration Target `hydrationMl` in ml (the developer's: 2,500), each a positive number, in one doc per Member (`nutritionTargets/{uid}`). What a day's intake is measured
against. Per day, not per meal or per week, and independent of Google Health's own goals. Only the
owning Member reads or writes them, not even another Member.
_Avoid_: goals, budget, limits

**Nutrition Settings**:
A Member's private switches for their nutrition, one doc per Member (`nutritionSettings/{uid}`).
`googleHealthSync` is `true` when the Member pushes their own Log Entries to Google Health;
off is spelled as the field's absence, never `false`. `glassMl` and `bottleMl` are the sizes in ml of the
Member's glass and bottle, a positive number each; absent means 200 and 946. Only the owning Member reads, creates or updates
it, not even another Member, and it is never hard-deleted.

**Log Entry**:
One thing a Member ate, one document in `nutritionLogs/{uid}/entries/{id}` in that Member's own log:
when (`eatenAt`), which `mealType` (`breakfast`, `lunch`, `dinner` or `snack`), its `source` (a saved
Food by `foodId`, or `quick` for a one-off with no Food), a `name` and the `nutrition` totals for
`servings` (a positive number, 1.5 allowed), both snapshotted so editing a Food later never rewrites
history: the `name` and the per-serving Nutrition (`nutrition` ÷ `servings`) never change after
logging, so a `servings` edit rescales the totals, while `mealType` and `eatenAt` change freely. `googleHealthId` is the data point it was pushed as, and a pushed data point can't be edited, so its
sync state is carried on the entry: no `googleHealthId` = not pushed; `googleHealthId` +
`googleHealthStale: true` (`false` is spelled as absence; only valid alongside `googleHealthId`) = to be
replaced; soft-deleted + `googleHealthId` = to be removed. The owning Member can set and clear both
fields on a soft-deleted entry and change nothing else on it.
It can be marked `estimated: true` when its numbers are a guess rather than a label or source;
`false` is spelled as absence, as on a Food.
A quick entry's `nutrition` is given per serving and multiplied by `servings`, as a Food's is.
A drink carries `mlPerServing` (positive), snapshotted like the Nutrition: its volume is that times `servings`.
A Log Entry may also snapshot a Food's `gramsPerServing` (positive) the same way, frozen after logging.
A drink also records its Google Health hydration data point, as `hydrationGoogleHealthId` and
`hydrationGoogleHealthStale`, which work as `googleHealthId` and `googleHealthStale` do.
Soft-deletable and never hard-deleted. Only the owning Member reads or writes it, not even another
Member.
_Avoid_: meal, record, diary entry

**Water Entry**:
Water a Member drank, one document in `waterLogs/{uid}/entries/{id}` in that Member's own water log: when
(`drankAt`) and `amountMl`, a positive number of ml. Its own collection rather than a Log Entry, as it has
no Nutrition. `googleHealthId` and `googleHealthStale` are its hydration data point's sync state, as on a Log
Entry. Soft-deletable and never hard-deleted. Only the owning Member reads or writes it, not even another
Member.
