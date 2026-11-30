/** Couleurs proposées pour les matières (le violet est volontairement absent, cf. cahier 4.1). */
export const SUBJECT_COLORS: { value: string; label: string }[] = [
  { value: '#38BDF8', label: 'Bleu ciel' },
  { value: '#60A5FA', label: 'Bleu' },
  { value: '#2DD4BF', label: 'Turquoise' },
  { value: '#34D399', label: 'Vert' },
  { value: '#A3E635', label: 'Citron vert' },
  { value: '#FBBF24', label: 'Jaune' },
  { value: '#FB923C', label: 'Orange' },
  { value: '#F87171', label: 'Rouge' },
  { value: '#F472B6', label: 'Rose' },
  { value: '#94A3B8', label: 'Gris' },
]

export const DEFAULT_SUBJECT_COLOR = SUBJECT_COLORS[0].value
