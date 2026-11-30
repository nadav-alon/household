import { useEffect, useState } from 'preact/hooks'

/** Whether the page is scrolled away from its top, so content can be under the sticky bar; false where `window` is missing. */
export function usePageScrolled(): boolean {
  const [scrolled, setScrolled] = useState(() => typeof window !== 'undefined' && window.scrollY > 0)
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 0)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  return scrolled
}
