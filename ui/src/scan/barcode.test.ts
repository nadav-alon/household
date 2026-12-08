import { describe, expect, it } from 'vitest'
import { barcode, isBarcode } from './barcode.ts'

describe('Barcode', () => {
  it.each(['12345670', '036000291452', '4006381333931', '10012345678902'])('accepts the GTIN %s', (value) => {
    expect(isBarcode(value)).toBe(true)
    expect(barcode(value)).toBe(value)
  })

  it.each(['', '1234567', '123456789', '12345678901234567', 'abcdefgh', '1234 5678', '12345670 '])(
    'rejects %j, the constructor naming it',
    (value) => {
      expect(isBarcode(value)).toBe(false)
      expect(() => barcode(value)).toThrow(JSON.stringify(value))
    },
  )
})
