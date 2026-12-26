import { act, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OfflineStrip } from './OfflineStrip.tsx'

function setOnLine(value: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(value)
}

afterEach(() => vi.restoreAllMocks())

describe('OfflineStrip', () => {
  it('keeps an empty status region mounted while online', () => {
    setOnLine(true)
    render(<OfflineStrip />)

    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('shows the strip on first render when the app starts offline', () => {
    setOnLine(false)
    render(<OfflineStrip />)

    const strip = screen.getByRole('status')
    expect(strip).toHaveTextContent('Offline. Changes will sync when you reconnect.')
    expect(strip.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('fills the same region on offline and empties it on online', () => {
    setOnLine(true)
    render(<OfflineStrip />)
    const strip = screen.getByRole('status')

    act(() => {
      setOnLine(false)
      window.dispatchEvent(new Event('offline'))
    })
    expect(screen.getByRole('status')).toBe(strip)
    expect(strip).toHaveTextContent('Offline.')

    act(() => {
      setOnLine(true)
      window.dispatchEvent(new Event('online'))
    })
    expect(screen.getByRole('status')).toBe(strip)
    expect(strip).toBeEmptyDOMElement()
  })
})
