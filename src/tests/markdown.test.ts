import { describe, expect, it } from 'vitest'
import { parseInline, parseMarkdown } from '../utils/markdown'
import { restoreMessages } from '../services/assistant/history'

describe('parseInline', () => {
  it('gras, italique et code', () => {
    expect(parseInline('un **gras** et *italique* et `code`')).toEqual([
      { t: 'text', v: 'un ' }, { t: 'bold', c: [{ t: 'text', v: 'gras' }] }, { t: 'text', v: ' et ' },
      { t: 'italic', c: [{ t: 'text', v: 'italique' }] }, { t: 'text', v: ' et ' }, { t: 'code', v: 'code' },
    ])
  })
  it('laisse le texte brut (étoiles isolées, multiplications) tel quel', () => {
    expect(parseInline('2 * 3 * 4')).toEqual([{ t: 'text', v: '2 * 3 * 4' }])
  })
  it('n’interprète pas le HTML', () => {
    expect(parseInline('<b>x</b>')).toEqual([{ t: 'text', v: '<b>x</b>' }])
  })
})

describe('parseMarkdown', () => {
  it('titres, listes à puces et numérotées, paragraphes', () => {
    const b = parseMarkdown('## Titre\nTexte\n\n- a\n- **b**\n\n1. un\n2. deux')
    expect(b.map((x) => x.t)).toEqual(['h', 'p', 'ul', 'ol'])
    expect(b[2]).toMatchObject({ items: [[{ t: 'text', v: 'a' }], [{ t: 'bold', c: [{ t: 'text', v: 'b' }] }]] })
  })
  it('bloc de code sans interpréter son contenu', () => {
    const b = parseMarkdown('```\n**pas gras**\n```')
    expect(b).toEqual([{ t: 'code', v: '**pas gras**' }])
  })
  it('bloc de code non fermé et texte vide', () => {
    expect(parseMarkdown('```\nabc')).toEqual([{ t: 'code', v: 'abc' }])
    expect(parseMarkdown('')).toEqual([])
  })
})

describe('restoreMessages', () => {
  it('rend expirées les actions en attente et écarte les entrées invalides', () => {
    const raw = [
      { id: 'm1', role: 'assistant', text: 'ok', rejected: 0, actions: [{ id: 'a1', status: 'pending', resolution: { ok: true, resolved: { kind: 'delete_item', itemId: 'p1', label: 'x' } } }, { id: 'a2', status: 'done', resolution: { ok: false, reason: 'r' } }, { nope: 1 }] },
      { id: 'm2', role: 'robot', text: 'x', actions: [] },
      'bizarre',
    ]
    const r = restoreMessages(raw)
    expect(r.length).toBe(1)
    expect(r[0]!.actions.map((a) => a.status)).toEqual(['expired', 'done'])
  })
  it('entrée non tableau', () => {
    expect(restoreMessages({})).toEqual([])
  })
})
