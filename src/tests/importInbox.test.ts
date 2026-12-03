import { describe, it, expect } from 'vitest'
import { hasIncoming, parseIncoming, pushIncoming, takeIncoming } from '../services/importInbox'

describe('importInbox', () => {
  it('accepte un message valide', () => {
    const r = parseIncoming({ type: 'studytrack-import', id: 'a', files: [{ name: 'notes.csv', text: 'Nom;Note' }] })
    expect(r.length).toBe(1)
    expect(r[0]?.name).toBe('notes.csv')
  })
  it('refuse les messages d’un autre type ou mal formés', () => {
    expect(parseIncoming(null).length).toBe(0)
    expect(parseIncoming({ type: 'autre', files: [] }).length).toBe(0)
    expect(parseIncoming({ type: 'studytrack-import', files: 'x' }).length).toBe(0)
    expect(parseIncoming({ type: 'studytrack-import', files: [{ name: 'a', text: '' }, { text: 42 }] }).length).toBe(0)
  })
  it('limite le nombre et la taille des fichiers', () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ name: `f${i}`, text: 'x' }))
    expect(parseIncoming({ type: 'studytrack-import', files: many }).length).toBe(4)
    expect(parseIncoming({ type: 'studytrack-import', files: [{ name: 'gros', text: 'x'.repeat(2_000_001) }] }).length).toBe(0)
  })
  it('donne un nom par défaut', () => {
    expect(parseIncoming({ type: 'studytrack-import', files: [{ text: 'a;b' }] })[0]?.name).toBe('pronote.csv')
  })
  it('met en attente puis vide la boîte', () => {
    pushIncoming([{ name: 'a.csv', text: 'x' }])
    expect(hasIncoming()).toBe(true)
    expect(takeIncoming().length).toBe(1)
    expect(hasIncoming()).toBe(false)
  })
})
