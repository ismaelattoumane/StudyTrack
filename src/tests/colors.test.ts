import { describe, it, expect } from 'vitest'
import { SUBJECT_COLORS, contrastRatio, readableTextColor, subjectCardStyle, tint } from '../utils/colors'

describe('tint', () => {
  it('convertit un hexadécimal en rgba', () => {
    expect(tint('#38BDF8', 0.5)).toBe('rgba(56, 189, 248, 0.5)')
    expect(tint('38bdf8', 1)).toBe('rgba(56, 189, 248, 1)')
  })
  it('borne la transparence et gère les couleurs invalides', () => {
    expect(tint('#000000', 5)).toBe('rgba(0, 0, 0, 1)')
    expect(tint('#000000', -1)).toBe('rgba(0, 0, 0, 0)')
    expect(tint('rouge', 0.5)).toBe('transparent')
  })
})

describe('readableTextColor', () => {
  it('texte sombre sur couleurs claires, blanc sur couleurs sombres', () => {
    expect(readableTextColor('#FBBF24')).toBe('#0b0f14')
    expect(readableTextColor('#38BDF8')).toBe('#0b0f14')
    expect(readableTextColor('#000000')).toBe('#ffffff')
    expect(readableTextColor('#1e3a8a')).toBe('#ffffff')
  })
  it('chaque couleur proposée a un texte lisible (contraste ≥ 4,5)', () => {
    for (const c of SUBJECT_COLORS) {
      const ratio = contrastRatio(c.value, readableTextColor(c.value))
      expect(ratio !== null && ratio >= 4.5).toBe(true)
    }
  })
  it('couleur invalide : blanc', () => {
    expect(readableTextColor('nimporte')).toBe('#ffffff')
  })
})

describe('subjectCardStyle', () => {
  it('bande à gauche et fond teinté', () => {
    const s = subjectCardStyle('#F87171')
    expect(s.borderLeft).toBe('6px solid #F87171')
    expect(s.backgroundColor).toBe('rgba(248, 113, 113, 0.12)')
  })
})
