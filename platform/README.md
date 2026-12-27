# data-platform

One Firebase store for side-project PWAs: zod schemas and security rules for every app's
collections, plus the `data-platform/client` helpers (`docs/client.md`) and the `data-platform/local`
kit (`docs/local-kit.md`). Standing a Household up is in `docs/household-setup.md`; restoring an export, with a drill, in `docs/restore-drill.md`.

The local kit's emulators listen on Auth 9099, Firestore 8090 and hub on a free port; set `DATA_PLATFORM_AUTH_PORT`,
`DATA_PLATFORM_FIRESTORE_PORT` and `DATA_PLATFORM_HUB_PORT` (optional) to run two kits side by side (`docs/local-kit.md`).

## MCP server: read and update the Household from Claude Code

A local stdio MCP server answers questions about the Household (its Items with their
State, its Recipes with their Ingredients and each Ingredient's linked Item, its Foods, its Categories) from a
Claude Code conversation, adds to it (catalogue Items, Recipes and Foods), logs what you ate to
your own nutrition log, sets an Item's State ("mark milk out"), and links an Ingredient to an
Item or marks it Assumed. It signs in with Google as your own Member, through a one-time browser
sign-in, so every read and write passes `firestore.rules`: no service account, no Admin SDK. A
soft-deleted record is never returned. The read tools return raw data; Claude works out what is
makeable or what to shop for.
The writes are `add_catalogue_item`, `add_food`, `set_food_nutrition`, `set_food_item`, `log_food`, `add_recipe`, `delete_recipe`, `set_recipe_nutrition`, `set_item_state` and `set_ingredient_link`;
each is validated by the domain zod schemas before it is sent. `add_recipe` takes a structured
Recipe that Claude has read from a URL or pasted text (the server has no scraper). The server asks
no confirmation of its own: Claude Code's tool-permission prompt is the only one.
It runs from a clone of this repo; the published package has no bin for it.

| Tool                   | Returns                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list_items`           | every live Item, with its State                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `list_recipes`         | every live Recipe, with its Ingredients; each Ingredient's `item` is its linked live Item, or `null`                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `list_foods`           | every live Food, with its `place`, `perServing`, `mlPerServing` (the volume of one serving in ml, for a drink), `gramsPerServing` (the mass of one serving in grams), `gramsPerTbsp` (the mass of one level tablespoon in grams) and `itemId` when linked to an Item                                                                                                                                                                                                                                                                                                                               |
| `list_categories`      | every live Category, with its id, name and default Shop (`defaultShopId`), so `add_catalogue_item`'s `categoryId` can be chosen                                                                                                                                                                                                                                                                                                                                                                                                        |
| `add_food`             | adds a Food from a name, optional place and serving label, per-serving Nutrition, optional `mlPerServing` (the volume of one serving in ml, for a drink), optional `gramsPerServing` (the mass of one serving in grams), optional `gramsPerTbsp` (the mass of one level tablespoon in grams) and `estimated` (true for a guess); returns its `id`                                                                                                                                                                                                                                                           |
| `set_food_nutrition`   | replaces a live Food's per-serving Nutrition and `estimated` flag (left out clears it) and optionally its `mlPerServing`, the volume of one serving in ml for a drink (left out keeps it, `null` clears it), `gramsPerServing`, the mass of one serving in grams, and `gramsPerTbsp`, the mass of one level tablespoon in grams (both grams fields: left out keeps it), validated as `add_food` validates them; Log Entries already logged keep their numbers; returns its `id`                                                                                                                        |
| `set_food_item`        | links a live Food to the live Item it is made from, or clears the link (`itemId` left out); an Item that already has a live Food is refused, the link being claimed atomically in `itemFoods/{itemId}` (see CONTEXT.md, Item claim); returns its `id`                                                                                                                                                                                                                                                                                  |
| `log_food`             | logs a Log Entry for the signed-in Member from a `foodId` (the entry copies the Food's `estimated` flag), or a quick name and Nutrition (`estimated: true` flags a guess), which may add `mlPerServing`, the volume of one serving in ml for a drink (a Food's entry copies it, and its `gramsPerServing`, from the Food); totals are per-serving Nutrition × `servings` (default 1); `mealType` is guessed from `eatenAt`'s local time (before 11:00 breakfast, before 16:00 lunch, after 21:30 snack, else dinner); returns its `id` |
| `add_catalogue_item`   | adds a new Item with its CatalogueItem (Category, Necessity, optional Shop override, Aisle, Tags); validated by the zod schemas first, and refused when the Category already has a live Item of that name                                                                                                                                                                                                                                                                                                                                                                                                  |
| `add_recipe`           | adds a live Recipe with its Ingredients from structured input; validated by the Recipe zod schema first; returns its `id`                                                                                                                                                                                                                                                                                                                                                                                                              |
| `delete_recipe`        | soft-deletes one live Recipe by its `id` (setting `deletedAt`; nothing is hard-deleted); an unknown or already deleted Recipe is an error and writes nothing; returns its `id`                                                                                                                                                                                                                                                                                                                                                         |
| `set_recipe_nutrition` | sets a live Recipe's entered Nutrition per Serving (`perServing` and a required `kind`, `source` or `estimate`), or clears it when `nutrition` is left out; an unknown or deleted Recipe is an error and writes nothing; returns its `id`                                                                                                                                                                                                                                                                                              |
| `set_item_state`       | sets one live Item's State and records it in State history, as the Catalogue app does                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `set_ingredient_link`  | links one Ingredient of a Recipe to an Item, marks it Assumed, or unlinks it; the input and the resulting Ingredients are validated by zod schemas first; returns the Recipe's `id`                                                                                                                                                                                                                                                                                                                                                    |

### One-time setup

1. In the Household's Google Cloud project (the Firebase project's), open APIs & Services →
   Credentials and create an **OAuth client ID** of type **Desktop app**. Note its client ID and
   client secret. (If the console asks for a consent screen first, configure it and add your own
   Google account as a test user.)
2. Put the config where the server reads it, in `~/.config/data-platform-mcp/config.json` (or in the
   directory named by `DATA_PLATFORM_MCP_DIR`; `DATA_PLATFORM_MCP_CONFIG_JSON` holds the same JSON
   inline instead of the file):

   ```json
   {
     "firebase": {
       "apiKey": "…",
       "authDomain": "…",
       "projectId": "…",
       "storageBucket": "…",
       "messagingSenderId": "…",
       "appId": "…"
     },
     "oauthClient": {
       "clientId": "….apps.googleusercontent.com",
       "clientSecret": "…"
     }
   }
   ```

   `firebase` is the Household's web app config, the one `npm run provision` prints.

3. From a clone, after `npm ci`, sign in once. A browser opens for Google; the server caches the
   refresh token in `tokens.json` beside the config, readable only by you:

   ```sh
   npm run mcp -- login
   ```

4. Register the server with Claude Code, with the absolute path of your clone:

   ```sh
   claude mcp add --scope user household -- node /path/to/data-platform/src/mcp/bin.ts
   ```

Your Google account has to be a Member of the Household; for anyone else every tool call fails with
the rules' `permission-denied`. If the cached sign-in is ever revoked, the server opens the browser
again on its next start.
