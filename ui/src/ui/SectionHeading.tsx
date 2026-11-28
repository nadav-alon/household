import './SectionHeading.css'

export interface SectionHeadingProps {
  /** The heading level to render: `h2` for a section of a screen, `h3` for one inside a section. */
  level: 2 | 3
  children: string
}

/** A section or list heading, set in title-medium. */
export function SectionHeading({ level, children }: SectionHeadingProps) {
  const Tag = `h${level}` as const
  return <Tag class="ui-section-heading">{children}</Tag>
}
