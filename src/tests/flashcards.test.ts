import { describe, it, expect } from 'vitest'
import { buildFlashcardMessages, parseFlashcards, shuffled } from '../services/flashcards'

describe('parseFlashcards', () => {
  it('lit un tableau JSON propre', () => {
    const r = parseFlashcards('[{"q":"2+2 ?","a":"4"},{"q":"Capitale ?","a":"Paris"}]')
    expect(r.length).toBe(2)
    expect(r[0]?.a).toBe('4')
  })
  it('tolère le texte et les blocs de code autour', () => {
    const r = parseFlashcards('Voici :\n```json\n[{"q":"Dérivée de x² ?","a":"2x"}]\n```\nBon courage !')
    expect(r.length).toBe(1)
  })
  it('accepte question/answer et ignore doublons et fiches vides', () => {
    const r = parseFlashcards('[{"question":"A ?","answer":"B"},{"q":"a ?","a":"C"},{"q":"","a":"x"},{"q":"Z"},42]')
    expect(r.length).toBe(1)
  })
  it('renvoie [] si ce n’est pas du JSON', () => {
    expect(parseFlashcards('désolé, je ne peux pas').length).toBe(0)
    expect(parseFlashcards('[pas du json]').length).toBe(0)
  })
  it('limite à 12 fiches', () => {
    const many = JSON.stringify(Array.from({ length: 30 }, (_, i) => ({ q: `q${i}`, a: `a${i}` })))
    expect(parseFlashcards(many).length).toBe(12)
  })
})

describe('buildFlashcardMessages / shuffled', () => {
  it('inclut matière, chapitre et notions', () => {
    const m = buildFlashcardMessages({ subject: 'Maths', chapter: 'Suites', description: null, notions: ['limite', 'raison'], count: 8 })
    expect(m[1]?.content.includes('Suites') && m[1]?.content.includes('limite')).toBe(true)
    expect(m[0]?.content.includes('8')).toBe(true)
  })
  it('mélange sans perdre d’éléments', () => {
    const s = shuffled([1, 2, 3, 4, 5], () => 0.3)
    expect([...s].sort().join('')).toBe('12345')
  })
})
