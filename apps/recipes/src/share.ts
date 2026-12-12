import type { Recipe } from './recipes/recipe-store.ts'

/** The query parameters the manifest's `share_target` names. */
export const SHARE_PARAMS = ['title', 'text', 'url'] as const

/** What the manifest's `share_target` hands over, each as the sharing app sent it. */
export type Share = Readonly<Record<(typeof SHARE_PARAMS)[number], string | null>>

/** The share a query string carries, or `null` when it carries none of the share parameters. */
export function readShare(search: string): Share | null {
  const params = new URLSearchParams(search)
  if (!SHARE_PARAMS.some((name) => params.has(name))) return null
  const read = (name: (typeof SHARE_PARAMS)[number]) => params.get(name)?.trim() || null
  return { title: read('title'), text: read('text'), url: read('url') }
}

/** The URL a share points at: the shared URL, else the first link in its text, which sharing apps often put there. */
export function sharedUrl({ url, text }: Share): string | null {
  return url ?? text?.match(/https?:\/\/[^\s<>"]+/i)?.[0].replace(/[.,;:!?)\]'"]+$/, '') ?? null
}

function hostOf(url: string): string | null {
  try {
    return new URL(url).host || null
  } catch {
    return null
  }
}

/**
 * The Wanted stub Recipe a share saves, or `null` when the share has nothing to name it by. It has no
 * Ingredients or Steps; its title is the shared title, else the source URL's host, else the text's first line,
 * and its notes are the shared text.
 */
export function stubRecipe(share: Share): Recipe | null {
  const sourceUrl = sharedUrl(share)
  const title = share.title ?? (sourceUrl && hostOf(sourceUrl)) ?? share.text?.split(/\r?\n/).find((line) => line.trim() !== '')?.trim()
  if (!title) return null
  return {
    title,
    ingredients: [],
    prepSteps: [],
    steps: [],
    wanted: true,
    ...(share.text !== null && { notes: share.text }),
    ...(sourceUrl !== null && { sourceUrl }),
  }
}
