import { describe, expect, it } from 'vitest'
import { parseInline, parseMarkdown } from '../utils/markdown'
import { normalizeConversations, restoreMessages, restoreStore, titleFrom, type Conversation, type Message } from '../services/assistant/history'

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

const msg = (role: 'user' | 'assistant', text: string): Message => ({ id: `${role}-${text}`, role, text, actions: [], rejected: 0 })
const conv = (id: string, at: string, n = 1): Conversation => ({ id, title: id, updatedAt: at, messages: Array.from({ length: n }, (_, i) => msg('user', `q${i}`)) })

describe('conversations', () => {
  it('titre = début de la première question', () => {
    expect(titleFrom([msg('user', 'Où j’en suis en maths ?')])).toBe('Où j’en suis en maths ?')
    expect(titleFrom([msg('user', 'a'.repeat(100))]).length).toBe(40)
    expect(titleFrom([])).toBe('Nouvelle conversation')
  })
  it('trie par récence, retire les vides et plafonne à 20', () => {
    const list = [conv('old', '2026-01-01'), conv('new', '2026-02-01'), conv('vide', '2026-03-01', 0)]
    expect(normalizeConversations(list).map((c) => c.id)).toEqual(['new', 'old'])
    const many = Array.from({ length: 30 }, (_, i) => conv(`c${i}`, `2026-01-${String(i + 1).padStart(2, '0')}`))
    expect(normalizeConversations(many).length).toBe(20)
  })
  it('relit un stockage valide et se remet d’un stockage cassé', () => {
    const raw = { activeId: 'x', conversations: [{ id: 'a', title: 'Hello', updatedAt: '2026-01-01', messages: [{ id: 'm', role: 'user', text: 'hi', actions: [], rejected: 0 }] }, { id: 'b' }, 7] }
    const s = restoreStore(raw, () => 'fresh')
    expect(s.activeId).toBe('x')
    expect(s.conversations.map((c) => c.id)).toEqual(['a'])
    expect(restoreStore(null, () => 'fresh')).toEqual({ activeId: 'fresh', conversations: [] })
  })
})
