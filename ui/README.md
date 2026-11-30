# household-ui

Shared Preact UI components and Material 3 theme for the Household apps. Ships as source; see
[docs/adr](docs/adr).

## Use

```
npm i github:nadav-alon/household-ui#v0.30.0
```

The app provides `preact`, `vite` (the `household-theme` script loads through it), `unplugin-icons` (with `compiler: 'jsx', jsx: 'preact'`),
`@iconify-json/material-symbols`, and the `@svgr/core` and `@svgr/plugin-jsx` that
`unplugin-icons`' JSX compiler loads.

Generate the app's colours from its own seed, then import the stylesheets and components:

```
npx household-theme '#e8590c' src/theme.css
```

```ts
import 'household-ui/ui/tokens.css'
import 'household-ui/ui/base.css'
import './theme.css'
import { Button } from 'household-ui/ui/Button.tsx'
import { TopAppBar } from 'household-ui/shell/TopAppBar.tsx'
```

## Testing

The test helpers ship under `household-ui/testing/*`; `vitest` and `@testing-library/preact` are optional peers, needed only if you import them:

```ts
import { stubModalDialog, stubViewport, actionLabels, teardownDialogs } from 'household-ui/testing/dialog.ts'
import { resetSnackbar } from 'household-ui/testing/snackbar.ts'
import { resetPendingPop } from 'household-ui/testing/pendingPop.ts'
```

## Gallery

`npm run gallery` builds and serves a page that renders every `ui/` and `shell/` component in its states, in light and dark side by side. A test fails when a component is exported but has no entry in `gallery/entries.tsx`; the gallery is not part of the package.
