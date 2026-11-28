import './SectionHeading.css'

export interface SectionHeadingProps {
  /** The heading level to render: `h2` for a section of a screen, `h3` for one inside a section. */
  level: 2 | 3
  /** Sets the heading in on-surface-variant, as a list subhead; otherwise it is on-surface. */
  subhead?: boolean
  children: string
}

/** A section or list heading, set in title-medium. */
export function SectionHeading({ level, subhead = false, children }: SectionHeadingProps) {
  const Tag = `h${level}` as const
  return <Tag class={subhead ? 'ui-section-heading ui-section-heading--subhead' : 'ui-section-heading'}>{children}</Tag>
}
