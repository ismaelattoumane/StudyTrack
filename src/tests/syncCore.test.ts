// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { decideSync, hashBackup, isEmptyBackup, stableStringify } from '../services/sync/syncCore'
import { checkPassphrase, decryptText, deriveKeys, encryptText } from '../services/sync/crypto'
import { normalizeServerUrl } from '../services/sync/syncClient'
import { SCHEMA_VERSION, type BackupFile } from '../services/backup/backup'
import { emptyPlanner } from '../services/planner'

function backup(over: Partial<BackupFile> = {}): BackupFile {
  return { schemaVersion: SCHEMA_VERSION, exportedAt: '2026-12-01T10:00:00.000Z', subjects: [], evaluations: [], chapters: [], notions: [], revisionSessions: [], objectives: [], settings: null, planner: null, ...over }
}

describe('decideSync', () => {
  const base = { lastRevision: 3, lastHash: 'a', remoteRevision: 3, localHash: 'a', localEmpty: false }
  it('rien à faire quand tout est à jour', () => {
    expect(decideSync(base)).toBe('nothing')
  })
  it('envoie quand seul cet appareil a changé', () => {
    expect(decideSync({ ...base, localHash: 'b' })).toBe('push')
  })
  it('récupère quand seul le serveur a changé', () => {
    expect(decideSync({ ...base, remoteRevision: 4 })).toBe('pull')
  })
  it('signale un conflit quand les deux ont changé', () => {
    expect(decideSync({ ...base, remoteRevision: 4, localHash: 'b' })).toBe('conflict')
  })
  it('serveur vide : envoie si on a des données, sinon rien', () => {
    expect(decideSync({ lastRevision: null, lastHash: null, remoteRevision: 0, localHash: 'x', localEmpty: false })).toBe('push')
    expect(decideSync({ lastRevision: null, lastHash: null, remoteRevision: 0, localHash: 'x', localEmpty: true })).toBe('nothing')
  })
  it('première connexion : récupère si l’appareil est vide, conflit sinon', () => {
    expect(decideSync({ lastRevision: null, lastHash: null, remoteRevision: 2, localHash: 'x', localEmpty: true })).toBe('pull')
    expect(decideSync({ lastRevision: null, lastHash: null, remoteRevision: 2, localHash: 'x', localEmpty: false })).toBe('conflict')
  })
  it('serveur revenu en arrière : conflit, jamais d’écrasement silencieux', () => {
    expect(decideSync({ ...base, remoteRevision: 1 })).toBe('conflict')
  })
  it('serveur vidé alors qu’on avait déjà synchronisé : renvoie les données locales', () => {
    expect(decideSync({ ...base, remoteRevision: 0, localHash: 'a' })).toBe('push')
  })
})

describe('empreinte des données', () => {
  it('ignore l’ordre des clés et la date d’export', async () => {
    const a = backup()
    const b = { ...backup({ exportedAt: '2030-01-01T00:00:00.000Z' }) }
    expect(await hashBackup(a)).toBe(await hashBackup(b))
    expect(stableStringify({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe(stableStringify({ a: [2, { c: 2, d: 1 }], b: 1 }))
  })
  it('change quand les données changent', async () => {
    const a = backup()
    const b = backup({ settings: { theme: 'dark', schoolYear: '2026-2027', dashboardPreferences: {}, calculationPreferences: { generalAverageMode: 'simple' } } })
    expect(await hashBackup(a)).not.toBe(await hashBackup(b))
  })
  it('isEmptyBackup', () => {
    expect(isEmptyBackup(backup())).toBe(true)
    expect(isEmptyBackup(backup({ planner: emptyPlanner() }))).toBe(true)
    const p = emptyPlanner()
    p.bac.examGrades = { maths: 12 }
    expect(isEmptyBackup(backup({ planner: p }))).toBe(false)
    expect(isEmptyBackup(backup({ settings: { theme: 'dark', schoolYear: 'x', dashboardPreferences: {}, calculationPreferences: { generalAverageMode: 'simple' } } }))).toBe(false)
  })
})

describe('chiffrement', () => {
  it('chiffre puis déchiffre', async () => {
    const { key } = await deriveKeys('une phrase secrete assez longue')
    const payload = await encryptText('Données élève — 15,5/20 ✓', key)
    expect(payload.data).not.toContain('Données')
    expect(await decryptText(payload, key)).toBe('Données élève — 15,5/20 ✓')
  })
  it('deux chiffrements du même texte diffèrent (IV aléatoire)', async () => {
    const { key } = await deriveKeys('une phrase secrete assez longue')
    const a = await encryptText('abc', key)
    const b = await encryptText('abc', key)
    expect(a.iv).not.toBe(b.iv)
    expect(a.data).not.toBe(b.data)
  })
  it('refuse une mauvaise phrase secrète avec un message lisible', async () => {
    const good = await deriveKeys('une phrase secrete assez longue')
    const bad = await deriveKeys('une autre phrase secrete longue')
    const payload = await encryptText('secret', good.key)
    await expect(decryptText(payload, bad.key)).rejects.toThrow('déchiffrer')
  })
  it('la même phrase donne le même jeton, une autre phrase un autre jeton', async () => {
    const a = await deriveKeys('une phrase secrete assez longue')
    const b = await deriveKeys('une phrase secrete assez longue')
    const c = await deriveKeys('une phrase secrete assez longue!')
    expect(a.token).toBe(b.token)
    expect(a.token).not.toBe(c.token)
    expect(a.token).toMatch(/^[0-9a-f]{64}$/)
  })
  it('détecte une phrase secrète trop faible', () => {
    expect(checkPassphrase('court')).not.toBeNull()
    expect(checkPassphrase('aaaaaaaaaaaaaaaa')).not.toBeNull()
    expect(checkPassphrase('mon chat mange du poisson')).toBeNull()
  })
})

describe('normalizeServerUrl', () => {
  it('accepte https et localhost, retire le / final', () => {
    expect(normalizeServerUrl('https://x.workers.dev/')).toBe('https://x.workers.dev')
    expect(normalizeServerUrl(' http://localhost:8787 ')).toBe('http://localhost:8787')
  })
  it('refuse http distant et les adresses invalides', () => {
    expect(() => normalizeServerUrl('http://exemple.com')).toThrow('https')
    expect(() => normalizeServerUrl('pas une adresse')).toThrow('invalide')
  })
})
