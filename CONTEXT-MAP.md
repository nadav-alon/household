# Context map

The household is one set of data and five packages. Each keeps the language and the decisions that
are particular to it; the terms they share are defined once, in platform.

| Package | Directory | Context | Decisions |
| --- | --- | --- | --- |
| `data-platform` | `platform/` | `platform/CONTEXT.md` | `platform/docs/adr/` |
| `household-ui` | `ui/` | none: it has no domain terms of its own | `ui/docs/adr/` |
| `home-catalogue` | `apps/catalogue/` | `apps/catalogue/CONTEXT.md` | `apps/catalogue/docs/adr/` |
| `recipes` | `apps/recipes/` | `apps/recipes/CONTEXT.md` | none yet |
| `nutrition` | `apps/nutrition/` | `apps/nutrition/CONTEXT.md` | `apps/nutrition/docs/adr/` |

## How they relate

- **platform** owns the data: the schemas, the Firestore rules and the Household, Member, Owner,
  Invite, Item, State, Recipe and Food terms every app uses. Its `platform/CONTEXT.md` is the one
  definition of every term more than one context uses.
- **catalogue**, **recipes** and **nutrition** are apps on platform's data. Each `CONTEXT.md` keeps
  only that app's own terms and points at platform's for the rest. Catalogue is the source of truth
  for what is at home; recipes reads it; nutrition links its Foods to its Items.
- **ui** is the shared Preact component kit all three apps consume as source. It holds no domain
  terms, so it has no context; its decisions are in `ui/docs/adr/`.

Decisions that bind one package live in its `docs/adr/`; there is no repo-wide `docs/adr/`.
