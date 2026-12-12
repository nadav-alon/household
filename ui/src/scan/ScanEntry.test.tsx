import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { stubModalDialog, teardownDialogs } from '../testing/dialog.ts'
import { TopAppBar } from '../shell/TopAppBar.tsx'
import { ScanEntry } from './ScanEntry.tsx'

let getUserMedia: ReturnType<typeof vi.fn>

function renderEntry(onScan = vi.fn()) {
  render(
    <TopAppBar title="Items">
      <ScanEntry onScan={onScan} />
    </TopAppBar>,
  )
  return onScan
}

beforeEach(() => {
  stubModalDialog()
  HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('BarcodeDetector', class {
    async detect() {
      return [{ rawValue: '4006381333931' }]
    }
  })
  getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [] })
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
})

afterEach(async () => {
  vi.unstubAllGlobals()
  await teardownDialogs()
})

describe('ScanEntry', () => {
  it('puts the scan icon in the top app bar, not where the screen renders it', async () => {
    renderEntry()
    const button = await screen.findByRole('button', { name: 'Scan barcode' })
    expect(button.closest('.shell-top-bar__actions')).not.toBeNull()
  })

  it('opens the scanner on the icon and hands the scanned Barcode to onScan once, closing the dialog', async () => {
    const onScan = renderEntry()
    fireEvent.click(await screen.findByRole('button', { name: 'Scan barcode' }))
    await waitFor(() => expect(onScan).toHaveBeenCalledWith('4006381333931'))
    expect(onScan).toHaveBeenCalledOnce()
    expect(document.querySelector('dialog')).not.toHaveAttribute('open')
  })

  it('says why when camera access is refused, and clears it on the next scan', async () => {
    getUserMedia.mockRejectedValueOnce(new DOMException('no', 'NotAllowedError'))
    renderEntry()
    fireEvent.click(await screen.findByRole('button', { name: 'Scan barcode' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Camera access needed to scan')
    fireEvent.click(screen.getByRole('button', { name: 'Scan barcode' }))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  })

  it('says the camera is unavailable when it cannot be opened for another reason', async () => {
    getUserMedia.mockRejectedValueOnce(new DOMException('none', 'NotFoundError'))
    renderEntry()
    fireEvent.click(await screen.findByRole('button', { name: 'Scan barcode' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Camera unavailable')
  })

  it('shows no icon where the browser cannot detect barcodes', () => {
    vi.unstubAllGlobals()
    renderEntry()
    expect(screen.queryByRole('button', { name: 'Scan barcode' })).toBeNull()
  })
})
