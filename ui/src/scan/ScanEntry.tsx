import { useEffect, useState } from 'preact/hooks'
import { TopAppBarActions } from '../shell/TopAppBar.tsx'
import type { Barcode } from './barcode.ts'
import { ScanButton } from './ScanButton.tsx'
import { ScannerDialog } from './ScannerDialog.tsx'

export interface ScanEntryProps {
  /** Called once per scan with the Barcode read from the camera or typed in. */
  onScan: (barcode: Barcode) => void
}

const FAILURE_MESSAGES = {
  denied: 'Camera access needed to scan',
  unavailable: 'Camera unavailable',
} as const

/** A screen's way into scanning: the icon in the top app bar, the dialog it opens, and why scanning failed. */
export function ScanEntry({ onScan }: ScanEntryProps) {
  const [open, setOpen] = useState(false)
  const [failure, setFailure] = useState<keyof typeof FAILURE_MESSAGES>()
  const [scanned, setScanned] = useState<Barcode>()
  // Handed on from an effect, which runs after the scanner Dialog's layout-effect cleanup has issued its history pop, so a
  // navigation in `onScan` finds that pop pending instead of racing it.
  useEffect(() => {
    if (scanned === undefined) return
    setScanned(undefined)
    onScan(scanned)
  }, [scanned])
  return (
    <>
      <TopAppBarActions>
        <ScanButton
          onClick={() => {
            setFailure(undefined)
            setOpen(true)
          }}
        />
      </TopAppBarActions>
      <ScannerDialog
        open={open}
        onScan={(barcode) => {
          setOpen(false)
          setScanned(barcode)
        }}
        onDenied={() => {
          setOpen(false)
          setFailure('denied')
        }}
        onUnavailable={() => {
          setOpen(false)
          setFailure('unavailable')
        }}
        onClose={() => setOpen(false)}
      />
      {failure !== undefined && <p role="alert">{FAILURE_MESSAGES[failure]}</p>}
    </>
  )
}
