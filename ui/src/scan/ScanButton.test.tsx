import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import { ScanButton } from './ScanButton.tsx'

afterEach(() => vi.unstubAllGlobals())

describe('ScanButton', () => {
  it('renders nothing where the browser has no BarcodeDetector', () => {
    const { container } = render(<ScanButton onClick={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('is a "Scan barcode" button that calls onClick where the browser can detect', () => {
    vi.stubGlobal('BarcodeDetector', class {})
    const onClick = vi.fn()
    render(<ScanButton onClick={onClick} />)
    fireEvent.click(screen.getByRole('button', { name: 'Scan barcode' }))
    expect(onClick).toHaveBeenCalledOnce()
  })
})
