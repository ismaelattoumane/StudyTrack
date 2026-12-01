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

// ---------- Utilisation des couleurs de matière dans l'interface ----------

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1]!, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Couleur de la matière avec transparence, pour un fond doux (ex. 0.14). Couleur invalide : fond transparent. */
export function tint(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex)
  if (!rgb) return 'transparent'
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.max(0, Math.min(1, alpha))})`
}

function luminance([r, g, b]: [number, number, number]): number {
  const lin = (v: number) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** Rapport de contraste WCAG entre deux couleurs hexadécimales (1 à 21). null si une couleur est invalide. */
export function contrastRatio(a: string, b: string): number | null {
  const ra = hexToRgb(a)
  const rb = hexToRgb(b)
  if (!ra || !rb) return null
  const [hi, lo] = [luminance(ra), luminance(rb)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

/** Texte noir ou blanc, selon ce qui se lit le mieux sur cette couleur (contraste WCAG). */
export function readableTextColor(hex: string): '#0b0f14' | '#ffffff' {
  const rgb = hexToRgb(hex)
  if (!rgb) return '#ffffff'
  const l = luminance(rgb)
  const contrastWithWhite = 1.05 / (l + 0.05)
  const contrastWithDark = (l + 0.05) / (luminance([11, 15, 20]) + 0.05)
  return contrastWithDark >= contrastWithWhite ? '#0b0f14' : '#ffffff'
}

/** Style d'une carte de matière : bande de couleur à gauche et fond teinté. */
export function subjectCardStyle(hex: string): { borderLeft: string; backgroundColor: string } {
  return { borderLeft: `6px solid ${hex}`, backgroundColor: tint(hex, 0.12) }
}
