import { readableTextColor } from '../../utils/colors'

interface SubjectChipProps {
  name: string
  color: string
  className?: string
}

/** Nom de matière sur fond plein de sa couleur, texte noir ou blanc selon le contraste. */
export function SubjectChip({ name, color, className = '' }: SubjectChipProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3.5 py-1 text-sm font-bold shadow-sm ${className}`}
      style={{ backgroundColor: color, color: readableTextColor(color) }}
    >
      {name}
    </span>
  )
}
