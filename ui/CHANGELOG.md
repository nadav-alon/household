# Changelog

## Unreleased

- `ui/ListRow` with `control` bleeds 16dp into the column's inline margin on each side and pads its content back, as link and activatable rows do, so the label's hover and pressed layer reaches 16dp past its content and the text stays where it was. The column needs at least 16dp of inline padding and no `overflow: hidden`, or the row is clipped or overflows. With `leading`, the layer still begins at the headline's start edge. This reaches every `control` row: the Catalogue's Aisles, Categories and Tags managers and Recipes' Cook mode and editor.
- The light `secondary-container` no longer equals `primary-container`: for a seed where the two came out within 5 CIE76 ΔE, its chroma is lowered to the highest that is apart from the primary container and from `surface-container-high` and `-highest`, and `on-secondary-container` follows it. A seed where they were already apart, and dark mode, are unchanged. Re-run `household-theme` to pick it up.
- `ui/SegmentedButton` with `iconOnly` takes `labelled`: `<SegmentedButton iconOnly labelled ... />` shows each option's label in label-small under its icon, and the segment is 48dp tall (not 40dp) and as wide as its label needs (at least 48dp). Without it the icon-only form is unchanged. Apps change nothing until they adopt it.
- `ui/ListRow` takes `supportingTone`: `<ListRow headline="Soap" supporting="Out" supportingIcon={BlockIcon} supportingTone="urgent" />` sets the icon and supporting text in the error colour instead of the tertiary one. It type-checks only alongside `supportingIcon`. Rows without it are unchanged.
- `ui/Dialog` takes `focusTitle`: `<Dialog focusTitle …>` opens with focus on its title, so no control has it and a phone raises no keyboard. Without it the dialog is unchanged. Apps change nothing until they adopt it.
- `ui/Snackbar` sits 16dp above the bottom navigation bar and safe area, and clears the FAB's 56dp plus 16dp only while a `ui/Fab` is mounted (`body:has(.ui-fab)`); on screens without a FAB it used to float 88dp up, over form fields. Apps drop any workaround for the old offset; both are dropped alongside this change: recipes' `:root:not(:has(.ui-fab)) .ui-snackbar` override, and the FAB's height in nutrition's Log screen padding.
- `shell/Navigation`'s rail (from 600px) is painted `surface` instead of `surface-container`, so it matches the page. The bottom bar is unchanged. Apps change nothing.
- `shell/TopAppBar` with `contentWidth` pads its content in by the column's real inline padding, `--shell-column-padding` (16dp, 24dp from 840px), so the title and actions line up with the column's content edges at every width; from 840px they used to sit 8dp outside them. This holds for a column whose `padding-inline` is `var(--shell-column-padding)`. A bar whose own padding is larger still wins; without `contentWidth` the bar is unchanged. A column still on `padding-inline: var(--md-sys-spacing-4)` must change it to the token, or from 840px the bar's content sits 8dp inside the content edge. `apps/catalogue`'s `.shell-top-bar[data-content-width]` override in `src/app.css` now yields the same value as the kit and can be dropped.
- `ui/Snackbar`'s `showSnackbar` takes an optional `secondaryAction` (`{ label, onAction }`, like `action`): `showSnackbar({ text: 'Logged Milk', action: undo, secondaryAction: { label: 'Running low', onAction } })` shows a second button after `action`, and pressing it behaves as pressing `action` does (runs `onAction`, dismisses the snackbar). The buttons sit together at the end of the bar and the text takes the remaining width. Without it the snackbar is unchanged. Apps change nothing until they adopt it.
- `ui/Fab` places itself from the content column's real inline padding, `--shell-column-padding` (16dp, 24dp from 840px), so its end edge lines up with the content's end edge at every width; from 840px it used to sit 8dp outside it. This holds for a column whose `padding-inline` is `var(--shell-column-padding)`: an app on the older recipe, `padding-inline: var(--md-sys-spacing-4)`, must change it to the token, or from 840px the FAB sits 8dp inside the content's end edge. `--shell-column-start` is now the title edge minus `--shell-column-padding` (was minus 16dp), so a `shell-content-start` column begins 8dp further toward the inline start from 840px and its content starts on the title with the token padding; an app still on 16dp padding gets content 8dp short of the title there. Below 840px nothing changes.

## 0.37.0

- `ui/ListRow` takes `destructive`: `<ListRow headline="Reset this device" destructive onActivate={reset} />` sets the headline in the error colour. Rows without it are unchanged.
- `ui/ListRow` with `onActivate` takes `aria-expanded` and `aria-controls`, set on its button: `<ListRow headline="Add a device" onActivate={toggle} aria-expanded={open} aria-controls="qr" />`. Rows without them are unchanged. Apps change nothing until they adopt it.

## 0.36.0

- `ui/SegmentedButton` fill segments (below 600px) grow from their content width instead of splitting the column equally, so the selected label is no longer truncated, and segment padding is 12dp inline (was 16dp) at every width. A segment can still shrink and clip its label if the content widths exceed the container. Apps change nothing.
- `ui/Chip` is 32dp tall, border included (was 34dp: the 1px outline was added to the 32dp height). Apps change nothing.
- `ui/SegmentedButton` icon-only segments are 48dp wide (were 44dp), so the three-segment control is 144dp wide (was 130dp) and each segment meets the 48dp touch-target width. Height is unchanged at 40dp with a 48dp target. Apps change nothing.
- `shell/TopAppBar` takes an opt-in `contentWidth`: `<TopAppBar title="Items" contentWidth />` holds the bar's content (title, navigation and actions) to the centred content column (`--shell-content-width`), 16dp inside it so it lines up with the column's content, while the bar's background still spans the window. Only a centred column is followed, not a `shell-content-start` one. Without it the bar is unchanged.
- From 840px (the expanded window class) the top app bar uses 24dp margins instead of 16dp: the title starts 24dp in, the navigation button 12dp in so its icon sits on the margin, and the actions 12dp from the end. `--shell-title-start` and `--shell-column-start` move with it, so a `shell-content-start` column and `ui/Fab` follow 8dp further in from 840px. Below 840px nothing changes.

## 0.35.0

- New `scan/ScanEntry`, the barcode scanner moved out of home-catalogue: `<ScanEntry onScan={(barcode) => …} />` puts a "Scan barcode" icon in the top app bar (inside `shell/TopAppBar`), opens a full-screen camera dialog from it, and calls `onScan` once with the `Barcode` read from the camera or typed in; a refused or unavailable camera shows a `role="alert"` line. The icon is absent where the browser has no `BarcodeDetector`. The parts are exported too: `scan/ScanButton`, `scan/ScannerDialog` (with `scan/ScannerDialog.css`), and `scan/barcode` (`Barcode`, `isBarcode`, `barcode`: a GTIN of 8, 12, 13 or 14 digits). Nothing in it knows the Catalogue. Apps change nothing until they adopt it.

## 0.34.0

- `ui/Menu` is drawn clear of clipping and scrolling ancestors: an open menu is `position: fixed`, placed from its trigger's box, so a trigger inside an `overflow: auto` row (such as a chip row) shows it whole. It follows the trigger when the page or an ancestor scrolls or the window resizes. Placement near the viewport's edges, keyboard use, Escape, outside press and focus return are unchanged. A `transform`, `filter` or `contain` on an ancestor of the trigger makes `fixed` relative to that ancestor, so keep those off the trigger's ancestors. Apps change nothing.
- `ui/ListRow` takes `supportingIcon`, a decorative icon (an `~icons/material-symbols/...` import) shown at 18dp before the supporting text: `<ListRow headline="Milk" supporting="Running low" supportingIcon={WarningIcon} />`. The icon and the text take the tertiary colour instead of on-surface-variant, and the icon is hidden from assistive tech, so the supporting text's accessible name is the text alone. A row with a leading control and supporting text stays 72dp. Rows with plain supporting text are unchanged.

## 0.33.0

- `ui/TextArea` cannot be resized and shows no resize grabber (`resize: none`, was `vertical`). Apps change nothing.
- `ui/CentredCard`'s surface takes the medium corner (12dp) instead of the large one (16dp), as M3 cards do. Apps change nothing.
- `ui/SearchBar` inside a `ui/Dialog` is painted `surface-container-highest` instead of `surface-container-high`, so it no longer matches the dialog's own surface. Outside a dialog it is unchanged. Apps change nothing.
- `ui/Dialog` full-screen variant (below 600px) is painted `surface` instead of `surface-container-high`. Its header takes the top app bar's insets: 64dp tall, 4dp before Close and 16dp after the confirm button, reaching the dialog's edges. Content has 16dp margins in place of the basic dialog's 24dp padding, and a `SearchBar` keeps its own fill, which stands out against the surface, with 8dp between it and the list that follows. Basic dialogs, and full-screen dialogs from 600px up, are unchanged.
- `ui/ListRow`: a `Checkbox` in the trailing slot of an activatable row (`onActivate`) toggles again when tapped. The row's rule that lifts controls above its row-wide hit area overrode the input's own position, leaving only a strip under the box tappable. Apps change nothing.
- `ui/ListRow` takes a `leading` slot, shown before the text and vertically centred, 16dp from it: `<ListRow headline="Milk" leading={<Checkbox aria-label="Select Milk" />} onActivate={open} />`. It works with plain, `onActivate`, `href` and `control` rows. The slot sits outside the row's link, label and text button, so operating it never activates or follows the row, nor toggles the row's `control`; give a leading control its own accessible name. A leading `Checkbox` keeps its 40dp state layer and 48dp target. On a link row the leading content is outside the link, so the row's hover layer does not cover it. Rows without `leading` are unchanged.
- `ui/FilterChip` takes an optional `icon`, shown at 18dp before the label while the chip is unselected; while selected the check takes its place. Chips without an icon are unchanged.
- `ui/SegmentedButton` has an opt-in icon-only form: pass `iconOnly` and give each option an `icon` (an `~icons/material-symbols/...` import). Each segment is then 44dp wide and 40dp tall with a 48dp target, shows only its icon, and keeps its `label` as the button's accessible name; the selected one has `aria-pressed="true"` and the secondary-container fill, without the leading check. Without `iconOnly`, the component looks as before.
- Text is set in Roboto, served with the package: `ui/tokens.css` imports `ui/fonts.css`, whose `@font-face` rules load Roboto 400 and 500 (latin and latin-ext, woff2) from `ui/fonts/`, so no request leaves the app's origin and it works offline. `--md-sys-typescale-font-family` now starts with `Roboto`, the system fonts remaining as fallbacks. Apps change nothing when they import `household-ui/ui/tokens.css` through a bundler; the font files (about 75 kB for the four) are emitted with the app's assets, and text in a host font now renders in Roboto, so widths shift slightly.
- Generated `primary-container`, `secondary-container` and `tertiary-container` are pale tones of their palettes: tone 90 in light, tone 30 in dark (for seed #e8590c, secondary-container is #ffdbce, not #fd9a72). Their on-colours are the tone of the same palette nearest the container that reaches 7:1 on it, replacing the white or black of `on-primary-container` and `on-tertiary-container`. `primary`, the other roles, and the error and warning roles are unchanged. Re-run `household-theme` to regenerate an app's `theme.css`; chips, segments, the navigation pill, banners and the FAB get quieter.
- New `ui/Menu`: a menu drawn over the content, anchored to the control that opens it, so opening and closing it moves nothing else on the page. `<Menu label="Recipe" items={[{ label, onSelect, selected }]} trigger={(props) => <Button {...props}>Recipe</Button>} />`; `trigger` renders the control and its `props` (`onClick`, `aria-haspopup`, `aria-expanded`, `aria-controls`) go on its button. The open menu is `surface-container` with level 2 elevation and 4dp corners, its items 48dp tall in label-large; an item with `selected` set is a `menuitemradio`, checked when `selected` is true, and shows a check then. Choosing an item calls its `onSelect` once and closes the menu; Escape or a press outside closes it too, and focus returns to the trigger (a press outside on a control that takes focus leaves focus there). Focus enters the menu on opening, and the arrow keys, Home and End move it between items. A menu that would run off the bottom of the viewport opens above the trigger when the whole menu fits there; when it fits neither side it opens on the side with more room and scrolls within it. One that would run off the inline end opens at the trigger's end edge when it fits there. Apps change nothing.
- A content column can start at the top app bar's title instead of being centred: put the class `shell-content-start` on an ancestor of the FAB (e.g. `<body>`) and write the column's rule as `margin-inline-start: var(--shell-column-start); max-width: var(--shell-content-width); padding-inline: var(--shell-column-padding);`. The column starts one column padding before the title edge (`--shell-title-start`) and keeps that padding, so its content starts exactly at the title; the padding is part of the recipe, since the FAB assumes it. From 600px, `ui/Fab` then ends at the content's end edge; below 600px nothing changes, and the top app bar still spans the window. `--shell-title-start` follows the bar: while a navigation button (a `BackButton`) is shown it adds the button and the bar's gap. Without the class, the column and the FAB are where they were.
- `ui/FilterChip` shows no outline while selected: the border keeps its 1dp width but turns transparent over the secondary-container fill, so dropping the outline does not change the chip's size. An unselected chip keeps its 1dp outline. Apps change nothing.
- `shell/TopAppBar` takes the `surface-container` colour while the page is scrolled away from the top, and returns to `surface` at the top, with no shadow in either state. Apps change nothing.
- `ui/Snackbar` is 48dp tall for a single line, its text centred, and a message holding a long unbroken word now wraps onto further lines inside the snackbar instead of being clipped at its edge. Apps change nothing.
- `ui/Dialog` now sits at elevation level 3 (`box-shadow: var(--md-sys-elevation-level3)`), so its edge no longer merges into the page behind it; a full-screen dialog stays flat. A plain `<p>` (one with no class) in a `Dialog`'s body is now body-medium in on-surface-variant, as M3 supporting text, so an app's plain paragraph needs no class. `ConfirmDialog`'s supporting text is unchanged.

## 0.32.0

- `ui/TextField`, `ui/TextArea` and `ui/Select` draw one focus indicator: the field's own 2dp primary outline, which keeps its error colour when invalid. The control no longer also gets the kit's global `:focus-visible` ring, which crossed the floated label.

## 0.31.0

- `ui/ListRow`: the hover and pressed state layer of an activatable row (`onActivate` or `href`) now spans the whole row, trailing element included, and reaches 16dp past the content on both sides. The row bleeds 16dp into its column's margin with `margin-inline` and pads its content back, so the text keeps its position. Apps change nothing, provided the list sits in a column with at least 16dp of inline padding (and no `overflow: hidden` on it); in a column without that padding the layer is clipped or overflows. With `onActivate`, the state layer is now on the row's `<li>`, not on the text button, so hovering or pressing the trailing control also shows it. A click anywhere on the row's layer, outside a trailing control, activates it. `ListRow` no longer accepts `control` together with `onActivate`. Plain and labelled-control rows are unchanged.
- `ui/ListRow`'s trailing slot lays several children out in one row, vertically centred, with an 8dp gap between them, so an adjacent mark and button no longer touch. A single trailing child sits where it did. The `control` wrapper is not part of this: it stays a plain block.
- `ui/SearchBar` shows focus on its pill, not on the inner input: the input draws no outline of its own, and the rounded `.ui-search-bar` container gets the kit's focus ring (2dp primary, 2dp offset) while the input is focused. The clear button keeps the global `:focus-visible` ring.
- `ui/ProgressIndicator` has a determinate linear form: `<ProgressIndicator variant="linear" label="Protein" value={40} max={100} />` fills the active indicator to `value / max` (a value above `max` fills it fully) and exposes `aria-valuenow` and `aria-valuemax`. A 4dp gap separates it from the track, which ends in a 4dp primary stop indicator; at a full value neither is drawn. `exceeded` draws the active indicator in the error colour for a value past its target. The indeterminate linear and circular forms are unchanged.
- `ui/ConfirmDialog` is now described by its supporting text: the `<dialog>` carries `aria-describedby` pointing at that line, so a screen reader announces it after the title. `supportingText` is now optional; without it there is no description. `ui/Dialog` takes `describedBy`, the id of an element inside it that describes it.
- `ui/SegmentedButton` takes `fill` (default `false`): below 600px the group spans its container's inline size and every segment has the same width, a label longer than its segment truncating with an ellipsis rather than overflowing. From 600px up, and without `fill`, segments hug their labels as before. Every label is now wrapped in a `<span class="ui-segmented__label">`, with or without `fill`, so code querying the option buttons' DOM sees the extra element.

## 0.30.0

- `Dialog`'s `children` may be a function of a guarded close, for an app's Cancel action: `<Dialog ...>{(close) => <DialogActions>...<button onClick={close}>Cancel</button></DialogActions>}</Dialog>`. It goes through the same step as Escape: with `hasUnsavedEdits` it opens "Discard changes?" (Keep editing stays, Discard calls `onClose` once), otherwise it calls `onClose` at once. A Cancel wired straight to `onClose` skips the guard.
- `startUpdateWatch` now passes an `onNeedReload` to `registerSW`, and `RegisterSW` accepts it. It stays quiet until the Member presses Reload, then reloads the page. With vite-plugin-pwa's `autoUpdate`, a newer build taking over no longer force-reloads the page, so `UpdateNotice` shows and Reload does the reload. In prompt mode Reload still activates the waiting build and reloads, exactly once, when it takes control.
- `ui/Fab` takes `extended` (default `false`): an M3 extended FAB showing `label` beside the icon, 56dp tall with 16dp padding, a 12dp icon-to-label gap and a label-large label (`ui-fab__label`, never wrapping), its width following the content. The icon-only form is unchanged.
- `ui/SectionHeading` children are no longer limited to a string: any Preact children render inside the heading.
- `ui/SectionHeading` takes an optional `id`, set on the heading, so a region can name itself with `aria-labelledby`.
- `ui/Switch` now shows a 40dp state layer centred on the handle: 8% on hover, 10% on keyboard focus and on press, in on-surface (primary when on), and the handle grows to 28dp while pressed. A disabled switch shows none.
- New `npm run gallery` (repo only, not shipped): builds and serves a page rendering every component in its states, light and dark. A test fails when an exported component is missing from it.
- **Breaking:** `resetSnackbar` is no longer exported by `ui/Snackbar`, nor `resetPendingPop` by `ui/pendingPop`. Import them from the new test helpers: `household-ui/testing/snackbar.ts` and `household-ui/testing/pendingPop.ts`.
- New `household-ui/testing/dialog.ts` ships the dialog test helpers (`stubModalDialog`, `stubViewport`, `actionLabels`, `teardownDialogs`), so an app no longer re-stubs `showModal` itself. `vitest` and `@testing-library/preact` are now optional peer dependencies, needed only by an app that imports `testing/*`.
- New `shell/TopAppBar.tsx` export `TopAppBarBack`: an arrow-back `IconButton` in the leading slot, labelled "Back" (`label` overrides). Props `onBack` and `label`; pressing it calls `onBack` and nothing else, and the arrow mirrors under rtl. Any leave guard stays with the caller.

## 0.29.0

- A dirty `Dialog` (`hasUnsavedEdits`) no longer calls the browser's `confirm()`. Closing it with Close, Escape, a backdrop tap, browser back or a browser-forced close opens a themed `ConfirmDialog`, "Discard changes?", with "Keep editing" and "Discard". Keep editing returns to the dialog with its edits; Discard calls `onClose`. A clean dialog still closes at once.

## 0.28.0

- New `ui/ConfirmDialog`: a basic dialog asking one question in place of the browser's `confirm()`. Props `open`, `title`, `supportingText`, `confirmLabel`, `cancelLabel`, `onConfirm`, `onCancel` and `destructive` (confirm in the error colour). Cancel, Escape, a backdrop tap and browser back all call `onCancel` through `Dialog`; it is declarative, so the caller sets `open`.

## 0.27.0

- **Breaking:** `Dialog`'s `closable` prop is gone. A dialog is a basic dialog at every width: 280–560dp wide, 28dp corners,
  centred, as tall as its content, with a headline-small title and no Close icon; its actions, Escape, a backdrop tap and
  browser back dismiss it. Long forms should opt into `variant="full-screen"`.
- `Dialog` takes `variant: 'basic' | 'full-screen'` (default `'basic'`). Below 600px a full-screen dialog fills the viewport
  with no corners; its header is a Close icon button (it closes like Escape, honouring `hasUnsavedEdits`), a title-large
  title and the new `confirm` slot for the confirming text button. Inside it the main part of a `DialogActions` row is hidden
  and its `destructive` action stays. From 600px up it renders as a basic dialog and `confirm` is not shown.

## 0.26.0

- New `ui/updates` and `ui/UpdateNotice`: the update watch and its notice, moved into the kit. Call `startUpdateWatch(registerSW)` once at app start with the app's own `registerSW` (the kit does not depend on the PWA plugin) and mount `<UpdateNotice />` once, app-wide. When a newer build takes over — `registerSW`'s `onNeedRefresh`, or the page's service worker controller changing — the notice shows "A new version is available." with Reload (reloads the page) and Dismiss (hides that announcement, not a later one). It is an advisory `AlertBanner`, so it uses the kit's colour and type roles in light and dark.

## 0.25.0

- `Fab` and `Snackbar` clear the bottom safe area (`env(safe-area-inset-bottom)`) as well as the bar: new token `--shell-bottom-clearance` in `ui/tokens.css` is the larger of `--shell-bar-height` and the inset under 600px (the bar height already includes the inset while a `Navigation` is mounted, so they are not summed) and the inset alone from 600px. With no inset they sit where they did.

## 0.24.0

- `Fab`, `IconButton`, `FilterChip`, `SegmentedButton` options and `ListRow` (its link, its label and its activate button) show the shared 8% hover and 10% pressed state layer through `ui-state-layer`; `Fab` and `IconButton` show none when disabled, and a `ListRow` whose control is disabled shows none. `ListRow`'s own hover rule is gone, so its hover layer now follows the row's `currentColor`.

## 0.23.0

- New `shell/Navigation`: a bottom navigation bar below 600px and a rail from 600px. Generic over the destination keys: props `destinations` (`{ key, label, icon, href }[]`), `active` (one of those keys) and `onSelect(key)`; router-agnostic. Each destination is a real `<a href>`: a plain primary click calls `onSelect` and prevents navigation, Ctrl, Cmd, Shift, Alt and middle clicks are left to the browser. The active one shows a secondary-container indicator and `aria-current="page"`; labels are label-medium; the bar pads `env(safe-area-inset-bottom)`.
- **Breaking for apps that set the shell tokens themselves:** `--shell-bar-height` and `--shell-rail-width` are now `0px` in `ui/tokens.css` and only non-zero while a `Navigation` is mounted, so `Fab` and `Snackbar` sit at the screen edge without one. An app that draws its own navigation must set them itself.

## 0.22.0

- `Button` filled, tonal and text variants show an 8% hover and a 10% pressed state layer of their content colour; a disabled one shows neither. The recipe is `ui/stateLayer.css`, applied by the `ui-state-layer` class, which `buttonClass` now includes. The `AlertBanner` text-button hover override is gone: the layer already follows `currentColor`.

## 0.21.0

- New `ui/ProgressIndicator`: an indeterminate M3 progress indicator, `variant="linear"` or `"circular"`, with a required `label` as its accessible name (`role="progressbar"`). Primary on a secondary-container track, 4dp thick; the animation stops under `prefers-reduced-motion`.

## 0.20.0

- Generated on-container roles: on-secondary-container reaches at least 7:1 on secondary-container in light and dark; on-primary-container and on-tertiary-container are white or black, whichever contrasts more with their container (the containers are unchanged, and 7:1 is out of reach on them). When primary's HCT hue is within 30° of error's, the error roles are built from a hue moved 30° away from primary's, so destructive text stays distinct from primary. Regenerate each app's `theme.css` with `household-theme` to pick this up.

## 0.19.0

- New `ui/Switch`: a native `<input type="checkbox" role="switch">` with an optional `label`; `checked`, `disabled`, `onChange` and the other input props pass through. The track is 52×32dp, the handle 16dp off and 24dp on, in a 48dp target. Disabled is drawn at 38% and takes no input. Space toggles it and a focus ring shows on the track.

## 0.18.0

- A `ListRow` whose control is disabled shows the default cursor over the whole row, sets its headline and supporting text in on-surface at 38%, and shows no hover state layer. It uses `:has(:disabled)` on `.ui-list-row__label`; rows with an enabled control are unchanged.

## 0.17.0

- `TextField`, `TextArea` and `Select` are outlined fields: the control is at least 3.5rem tall with a transparent background and 4dp corners, so it no longer reads as a hole in a dialog. The label sits inside in body-large and floats into a notch in the top outline, in body-small, when the control is focused or holds a value (a `Select` is always floated). The outline is outline-coloured at rest, primary when focused and error when invalid.
- Markup: each field is now `.ui-field__container` holding the control, its `<label>`, a decorative `.ui-field__outline` and the error beneath; the control's own border is transparent and the outline draws it. `TextField` and `TextArea` default `placeholder` to a space, which the floating label relies on.
- The error message under a field is inset 16dp from each side, in line with M3's supporting text.
- `Select` hides the native arrow and shows a trailing 24dp arrow-drop-down icon in on-surface-variant that ignores pointer events.

## 0.16.0

- A disabled `Checkbox` is drawn in on-surface at 38%: the border when unselected, the fill (with a surface check) when selected, and its label. It shows no state layer on hover, focus or press, and its input and label use the default cursor instead of a pointer.

## 0.15.1

- A disabled `Button` with `variant="text"` has a transparent background instead of the grey container; filled and tonal keep the 12% on-surface container, and every variant keeps its 38% on-surface label.

## 0.15.0

- New `SectionHeading` (`ui/SectionHeading.tsx`, `ui/SectionHeading.css`): an `h2` or `h3` from its `level` prop, set in title-medium (`--md-sys-typescale-title-medium-*`) with its margin reset, in on-surface. `subhead` sets it in on-surface-variant, for list subheads.

## 0.14.0

- New `SearchBar` (`ui/SearchBar.tsx`, `ui/SearchBar.css`): a native `<input type="search">` controlled through `value` and `onChange(value)`. `label` is its accessible name and the hint inside the field. It is 3.5rem tall with the full corner on surface-container-high, with a leading 24dp search icon hidden from assistive tech, body-large text, and the native cancel button hidden. A trailing `IconButton` ("Clear search") shows only while the value is not empty; pressing it reports `''` and keeps focus in the input.

## 0.13.0

- `TopAppBar` spans the window: its padding no longer reads `--shell-content-width`, so the title and actions are no longer confined to the content column.
- `TopAppBar` start padding is 4dp when the navigation slot has content (the 48dp target starts 4dp from the edge, the icon at 16dp) and 16dp when it is empty; end padding is 4dp when the actions slot has content and 16dp otherwise. This uses `:has()`.

## 0.12.0

- `--shell-bar-height` and `--shell-rail-width` are both `5rem` (80dp), down from `5.5rem` and `6.5rem`, matching the M3 navigation bar and rail; `Fab` and `Snackbar` still position from them. An app's navigation labels must use label-medium (`--md-sys-typescale-label-medium-*`), because "Shopping list" at 14px does not fit an 80dp rail.

## 0.11.0

- `AlertBanner` has the medium (12dp) corner and a leading 24dp icon, hidden from assistive tech and drawn in the banner's on-colour: an error symbol for `urgent` and an info symbol for `advisory`. The banner's text, action and dismiss button are unchanged.

## 0.10.0

- New `Checkbox` (`ui/Checkbox.tsx`, `ui/Checkbox.css`): a native `<input type="checkbox">` with an 18dp box (on-surface-variant outline; primary fill with an on-primary check when selected), a 40dp state layer on hover (inside `(hover: hover)`) and focus-visible, and a 48dp hit area. `checked`, `onChange` and the other input props pass through. An optional `label` renders a tappable label beside the box in a row at least 48dp tall; without one, give it an `aria-label`.
- **Breaking:** `ListRow.css` no longer styles `input[type=checkbox]` in the trailing slot, so a bare native checkbox there is unstyled. Pass `<Checkbox />` as the list row `control`; the row still toggles it from a tap anywhere on it.

## 0.9.0

- `SegmentedButton` segments stay 2.5rem tall at every width: `ListRow` no longer raises them to 3rem inside a stacked row below 600px. A transparent `::after` extends each segment's hit area to at least 3rem tall without changing its layout height; `.ui-segmented__option` is now `position: relative` and `display: inline-flex`.
- The selected `SegmentedButton` segment shows a leading 18dp check icon, hidden from assistive tech.

## 0.8.0

- `FilterChip` is a 2rem container with the small (8dp) corner; a transparent `::after` extends its hit area to at least 3rem tall without changing the layout height. `.ui-filter-chip` is now `position: relative`, `box-sizing: border-box`, and `display: inline-flex` with `align-items: center` (it was the button's default inline-block), which can shift baseline alignment in a row of chips.
- A selected `FilterChip` shows a leading 18dp check icon, hidden from assistive tech; padding is 8dp before the icon, 16dp without it, 16dp trailing.

## 0.7.0

- `ListRow` is 56dp with one line of text and 72dp with two, in every kind of row: plain, link, control and `onActivate`. Padding no longer adds to the minimum height, and a row with supporting text carries `ui-list-row--two-line`.
- `ListRow` is transparent on its container rather than painting `surface`.
- A `muted` `ListRow` headline is no longer italic; it stays on-surface-variant.
- An SVG in a `ListRow`'s trailing slot is 1.5rem square, as a block.

## 0.6.1

- `Button`: every `.ui-button`, in each variant and in its anchor form, has a touch target of at least 48dp
  tall, and 48dp wide when narrower, centred on the 40dp container. A transparent `::after` supplies it,
  so the container's size and the layout are unchanged. `.ui-button` is now `position: relative`.
  The `::after` extends 4px past a button's top and bottom, and sideways on buttons narrower than 48px, which counts
  as scrollable overflow: check that no `overflow: auto` or `scroll` ancestor has an edge flush with a button.

## 0.6.0

- **Breaking:** the type scale is the M3 scale's 15 styles. `tokens.css` defines
  `--md-sys-typescale-<role>-<size>-size`, `-line-height`, `-weight` and `-tracking` for each of
  display, headline, title, body and label in large, medium and small, at M3's baseline values. These tokens
  are removed; read the role that fits the text instead:
  - `--md-sys-typescale-display-size` → `--md-sys-typescale-display-medium-size` (and its line height, weight, tracking)
  - `--md-sys-typescale-headline-size` → `--md-sys-typescale-headline-small-size` (a dialog title) or `-headline-medium-size` (a page heading)
  - `--md-sys-typescale-title-size` → `--md-sys-typescale-title-large-size`
  - `--md-sys-typescale-body-size` → `--md-sys-typescale-body-large-size`
  - `--md-sys-typescale-label-size` → `--md-sys-typescale-label-large-size` (buttons, chips), or `-label-medium-size` for smaller labels
  - `--md-sys-typescale-line-height` → the `-line-height` token of the same role, e.g. `--md-sys-typescale-body-large-line-height`
- The kit sets its text in roles: `TopAppBar` title in title-large; `Dialog` title in headline-small;
  `Button`, `Chip`, `FilterChip` and `SegmentedButton` labels in label-large; `ListRow` headline in
  body-large and supporting text in body-medium; field labels and errors in body-small; `AlertBanner` and
  `Snackbar` text in body-medium; `CentredCard` name in title-large and its `h1` in headline-medium. The body
  is set in body-large. Line heights now sit on the 4dp grid and weights and letter spacing follow M3.

## 0.5.2

- `CentredCard`: the card surface is a filled card, `surface-container-highest` with the level-0 elevation
  (no shadow), instead of `surface-container` with a level-1 shadow.

## 0.5.1

- `IconButton`: `title` defaults to `label`, so every icon-only button gets a hover tooltip; a caller's own
  `title` still wins. `aria-label` is unchanged.

## 0.5.0

- `AlertBanner`: `action` can be a link. Given `{ label, href }` instead of `{ label, onAction }`, it renders a
  native `<a href>` with the text-button look, so modified clicks open it in another tab.

## 0.4.0

- `AlertBanner`: a `role="alert"` banner taking a message, an optional `action` and `onDismiss`, in an
  `urgent` (default) or `advisory` tone, themed only through colour-role tokens.

## 0.3.0

- The household theme emits a `warning` (amber) role family: `--md-sys-color-warning`, `-on-warning`,
  `-warning-container` and `-on-warning-container`, in light and dark. The hue is fixed amber, like
  `error`, whatever the seed; text contrast is at least 4.5:1. Regenerate `theme.css` to get them.

## 0.2.0

- `SnackbarMessage` takes an optional `onDismiss`, called once when the message times out, is
  dismissed, or is replaced by another message, and never when its action is pressed.

## 0.1.0

First release, extracted from home-catalogue's `src/ui/` and `src/shell/`.

- Components: Button, CentredCard, Chip, Dialog, DialogActions, Fab, Field and FieldError,
  FilterChip, Icon, IconButton, ListRow, SegmentedButton, Select, Snackbar, TextArea, TextField,
  and TopAppBar, with their CSS and tests; `base.css` and `tokens.css`.
- `colourRoles` and `colourRolesCss`, and the `household-theme` script that writes an app's
  `theme.css` from its seed colour. No `theme.css` ships.
- `CentredCard` takes an `appName` prop; it no longer says "Home Catalogue".
- Ships as source, installable as `github:nadav-alon/household-ui#v0.1.0`.
