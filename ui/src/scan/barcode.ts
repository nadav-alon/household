declare const barcodeBrand: unique symbol

/** A GTIN as printed on a product: 8, 12, 13 or 14 digits (EAN-8, UPC-A, EAN-13, ITF-14). */
export type Barcode = string & { readonly [barcodeBrand]: true }

/** The guard. */
export function isBarcode(value: string): value is Barcode {
  return /^(\d{8}|\d{12,14})$/.test(value)
}

/** The constructor: narrows, or throws naming the offending value. */
export function barcode(value: string): Barcode {
  if (!isBarcode(value)) throw new Error(`Not a Barcode: ${JSON.stringify(value)}`)
  return value
}
