import { PATHS, type IconName } from '../../shared/icons'

export type { IconName }

export function Icon({ name, outline = false }: { name: IconName; outline?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
      <path
        d={PATHS[name]}
        fillRule="evenodd"
        {...(outline ? { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7 } : { fill: 'currentColor' })}
      />
    </svg>
  )
}
