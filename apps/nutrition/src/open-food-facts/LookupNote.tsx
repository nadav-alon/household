/** What became of a barcode lookup: still asking, prefilled, or why the fields were left for typing. */
export type LookupStatus = 'none' | 'asking' | 'found' | 'unknown' | 'failed'

/** The note a form shows under its prefilled fields for how the lookup went; nothing while there is none to tell. */
export function LookupNote({ status }: { status: LookupStatus }) {
  if (status === 'found') return <p role="status">Prefilled from Open Food Facts for one serving. Check it against the label, and untick Estimated once you have.</p>
  if (status === 'unknown') return <p role="status">Open Food Facts does not know this barcode.</p>
  if (status === 'failed') return <p role="status">Could not reach Open Food Facts.</p>
  return null
}
