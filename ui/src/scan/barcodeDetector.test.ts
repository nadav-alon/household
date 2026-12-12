import { afterEach, describe, expect, it, vi } from 'vitest'
import { nativeBarcodeDetector } from './barcodeDetector.ts'

afterEach(() => vi.unstubAllGlobals())

describe('nativeBarcodeDetector', () => {
  it('is undefined where the browser has no BarcodeDetector', () => {
    expect(nativeBarcodeDetector()).toBeUndefined()
  })

  it("is the browser's BarcodeDetector where it has one", () => {
    class Detector {}
    vi.stubGlobal('BarcodeDetector', Detector)
    expect(nativeBarcodeDetector()).toBe(Detector)
  })
})
