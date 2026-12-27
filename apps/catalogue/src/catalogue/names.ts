/**
 * Whether two Item or Shop names are the same name, ignoring case and surrounding spaces.
 * Tags and Aisles match through the platform's narrower `normalizeName` instead, which their
 * name reservations are keyed on.
 */
export function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}
