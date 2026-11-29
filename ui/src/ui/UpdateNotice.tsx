import { useEffect, useState } from 'preact/hooks'
import { AlertBanner } from './AlertBanner.tsx'
import { watchUpdates } from './updates.ts'

/**
 * Tells the Member a newer build has taken over, with Reload and Dismiss. Mount it once, app-wide, and call
 * `startUpdateWatch` at app start. Dismiss hides the current announcement only; a later one shows again.
 */
export function UpdateNotice() {
  const [announcement, setAnnouncement] = useState(0)
  const [dismissed, setDismissed] = useState(0)

  useEffect(() => watchUpdates(setAnnouncement), [])

  if (announcement === 0 || announcement === dismissed) return null
  return (
    <AlertBanner
      tone="advisory"
      message="A new version is available."
      action={{ label: 'Reload', onAction: () => window.location.reload() }}
      onDismiss={() => setDismissed(announcement)}
    />
  )
}
