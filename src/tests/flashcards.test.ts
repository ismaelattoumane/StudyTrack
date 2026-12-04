import { describe, it, expect } from 'vitest'
import { answerCard, buildFlashcardMessages, dueCards, mergeCards, parseFlashcards, shuffled } from '../services/flashcards'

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

describe('révision espacée des fiches', () => {
  const deck = { cards: [{ q: 'a', a: '1' }, { q: 'b', a: '2', box: 2, due: '2099-01-01' }], updatedAt: '' }
  it('dueCards : jamais vue = à revoir, future = non', () => {
    const r = dueCards({ c1: deck }, '2026-12-04')
    expect(r.length).toBe(1)
    expect(r[0]?.index).toBe(0)
  })
  it('answerCard : réussite fait avancer la fiche hors de la liste du jour', () => {
    const d = answerCard(deck, 0, true, '2026-12-04')
    expect(dueCards({ c1: d }, '2026-12-04').length).toBe(0)
    expect(d.cards[1]).toBe(deck.cards[1])
  })
  it('mergeCards : sans doublon, garde le calendrier existant', () => {
    const m = mergeCards(deck.cards, [{ q: 'A', a: 'x' }, { q: 'c', a: '3' }])
    expect(m.length).toBe(3)
    expect(m[1]?.box).toBe(2)
  })
  it('buildFlashcardMessages inclut le texte source', () => {
    const m = buildFlashcardMessages({ subject: 'Maths', chapter: 'S', description: null, notions: [], count: 5, source: 'Une suite est géométrique' })
    expect(m[1]?.content).toContain('Une suite est géométrique')
  })
})
