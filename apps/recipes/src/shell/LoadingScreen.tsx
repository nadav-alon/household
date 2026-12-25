import type { ComponentChildren } from 'preact'
import { TopAppBar } from 'household-ui/shell/TopAppBar.tsx'
import { ProgressIndicator } from 'household-ui/ui/ProgressIndicator.tsx'

/** A screen waiting for its data: the app bar with the screen's `title` (and any `children`, such as Back), and the progress indicator. The label is also printed as visible text under it, hidden from assistive technology because the progressbar already carries that name. */
export function LoadingScreen({
  title,
  label,
  children,
}: {
  title: string
  label: string
  children?: ComponentChildren
}) {
  return (
    <TopAppBar title={title} contentWidth>
      {children}
      <main class="screen screen--loading">
        <ProgressIndicator variant="circular" label={label} />
        <p aria-hidden="true">{label}</p>
      </main>
    </TopAppBar>
  )
}
