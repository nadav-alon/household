import { render } from 'preact'
import { useState } from 'preact/hooks'
import { Dialog } from '../../src/ui/Dialog.tsx'
import '../../src/ui/tokens.css'

/** The page the Dialog's browser tests drive: a Dialog opened by a button, and a stand-in for an app's router that navigates with `pushState`. */
function Harness() {
  const [open, setOpen] = useState(false)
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
      <Dialog open={open} title="Edit" onClose={close} hasUnsavedEdits={dirty}>
        <label>
          <input type="checkbox" checked={dirty} onChange={(event) => setDirty(event.currentTarget.checked)} />
          Unsaved edits
        </label>
        <button
          onClick={() => {
            setOpen(false)
            navigate('#/next')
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
