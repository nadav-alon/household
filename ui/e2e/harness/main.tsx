import { render } from 'preact'
import { useState } from 'preact/hooks'
import { Dialog } from '../../src/ui/Dialog.tsx'
import { afterPendingPop } from '../../src/ui/pendingPop.ts'
import '../../src/ui/tokens.css'

/** The page the Dialog's browser tests drive: a Dialog opened by a button, and a stand-in for an app's router that navigates with `pushState`. */
function Harness() {
  const [open, setOpen] = useState(false)
  const [focusTitle, setFocusTitle] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [closes, setCloses] = useState(0)
  const [route, setRoute] = useState(location.hash)
  const navigate = (hash: string) => {
    history.pushState(null, '', hash)
    setRoute(hash)
  }
  const close = () => {
    setOpen(false)
    setCloses((count) => count + 1)
  }
  return (
    <main>
      <p data-testid="route">{route}</p>
      <p data-testid="closes">{closes}</p>
      <button onClick={() => setOpen(true)}>Open</button>
      <button
        onClick={() => {
          setFocusTitle(true)
          setOpen(true)
        }}
      >
        Open on title
      </button>
      <Dialog open={open} title="Edit" onClose={close} hasUnsavedEdits={dirty} focusTitle={focusTitle}>
        <label>
          <input type="checkbox" checked={dirty} onChange={(event) => setDirty(event.currentTarget.checked)} />
          Unsaved edits
        </label>
        <button
          onClick={() => {
            setOpen(false)
            // Preact queues the re-render that closes the Dialog on a microtask; this one follows it, so the navigation comes
            // after the close has committed and the Dialog's pop is pending, as an app's router follows a resolved lookup.
            void Promise.resolve().then(() => afterPendingPop(() => navigate('#/next')))
          }}
        >
          Close and navigate
        </button>
        <button onClick={() => navigate('#/inner')}>Navigate inside</button>
      </Dialog>
    </main>
  )
}

render(<Harness />, document.getElementById('app')!)
