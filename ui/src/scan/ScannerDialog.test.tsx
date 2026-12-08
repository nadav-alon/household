import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { stubModalDialog, teardownDialogs } from '../testing/dialog.ts'
import { ScannerDialog } from './ScannerDialog.tsx'

const track = { stop: vi.fn() }
let detected: string[][]

function handlers() {
  return { onScan: vi.fn(), onDenied: vi.fn(), onUnavailable: vi.fn(), onClose: vi.fn() }
}

beforeEach(() => {
  stubModalDialog()
  track.stop.mockClear()
  detected = []
  HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('BarcodeDetector', class {
    async detect() {
      return (detected.shift() ?? []).map((rawValue) => ({ rawValue }))
    }
  })
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [track] }) } })
})

afterEach(async () => {
  vi.unstubAllGlobals()
  await teardownDialogs()
})

describe('ScannerDialog', () => {
  it('hands the first detected Barcode to onScan once, releasing the camera', async () => {
    detected = [[], ['not a barcode', '4006381333931'], ['12345670']]
    const h = handlers()
    render(<ScannerDialog open {...h} />)
    await waitFor(() => expect(h.onScan).toHaveBeenCalledWith('4006381333931'))
    expect(h.onScan).toHaveBeenCalledOnce()
    expect(track.stop).toHaveBeenCalled()
  })

  it('calls onDenied when the Member refuses the camera', async () => {
    navigator.mediaDevices.getUserMedia = vi.fn().mockRejectedValue(new DOMException('no', 'NotAllowedError'))
    const h = handlers()
    render(<ScannerDialog open {...h} />)
    await waitFor(() => expect(h.onDenied).toHaveBeenCalledOnce())
    expect(h.onUnavailable).not.toHaveBeenCalled()
  })

  it('calls onUnavailable when the camera cannot be opened for another reason', async () => {
    navigator.mediaDevices.getUserMedia = vi.fn().mockRejectedValue(new DOMException('none', 'NotFoundError'))
    const h = handlers()
    render(<ScannerDialog open {...h} />)
    await waitFor(() => expect(h.onUnavailable).toHaveBeenCalledOnce())
    expect(h.onDenied).not.toHaveBeenCalled()
  })

  it('takes a typed Barcode, rejecting one that is not', async () => {
    const h = handlers()
    render(<ScannerDialog open {...h} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Type the barcode' }))
    const input = screen.getByLabelText('Barcode')
    fireEvent.input(input, { target: { value: '123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Use barcode' }))
    expect(await screen.findByText('Not a barcode')).toBeInTheDocument()
    expect(h.onScan).not.toHaveBeenCalled()
    fireEvent.input(input, { target: { value: ' 12345670 ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Use barcode' }))
    expect(h.onScan).toHaveBeenCalledWith('12345670')
    expect(track.stop).toHaveBeenCalled()
  })

  it('calls onClose from Cancel, scanning nothing', async () => {
    const h = handlers()
    render(<ScannerDialog open {...h} />)
    await waitFor(() => expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(h.onClose).toHaveBeenCalledOnce()
    expect(h.onScan).not.toHaveBeenCalled()
  })

  it('does not open the camera while closed', () => {
    render(<ScannerDialog open={false} {...handlers()} />)
    expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled()
  })
})
