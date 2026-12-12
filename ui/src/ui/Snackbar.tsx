import { useEffect, useRef, useState } from 'preact/hooks'
import { consume, hold, release, releaseStaleFocusHold, showSnackbar, watchSnackbar } from '../internal/snackbarState.ts'
import type { SnackbarMessage } from '../internal/snackbarState.ts'
import { Button } from './Button.tsx'
import './Snackbar.css'

export type { SnackbarMessage }
export { showSnackbar }

/**
 * Renders the current snackbar, if any. Mount it once, app-wide: the `role="status"` region stays
 * in the document while empty so that screen readers announce a message when it appears.
 *
 * A message shown from a screen rendered outside the host's subtree is not displayed.
 */
export function SnackbarHost() {
  const [message, setMessage] = useState<SnackbarMessage | null>(null)

  const regionRef = useRef<HTMLDivElement>(null)

  useEffect(() => watchSnackbar(setMessage), [])
  useEffect(() => {
    if (regionRef.current) releaseStaleFocusHold(regionRef.current)
  }, [message])

  return (
    <div
      ref={regionRef}
      class="ui-snackbar"
      role="status"
      onPointerEnter={() => hold('pointer')}
      onPointerLeave={() => release('pointer')}
      onFocusIn={() => hold('focus')}
      onFocusOut={() => release('focus')}
    >
      {message && <p class="ui-snackbar__text">{message.text}</p>}
      {[message?.action, message?.secondaryAction].map(
        (action) =>
          message &&
          action && (
            <Button
              key={action.label}
              variant="text"
              onClick={() => {
                consume(message)
                action.onAction()
              }}
            >
              {action.label}
            </Button>
          ),
      )}
    </div>
  )
}
