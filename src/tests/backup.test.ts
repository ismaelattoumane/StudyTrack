import 'fake-indexeddb/auto'
import { describe, it, expect } from 'vitest'
import { IndexedDBStorage } from '../services/storage.indexeddb'
import { exportBackup, importBackup } from '../services/backup/backup'
import type { StorageRepository } from '../services/storage'

let dbCounter = 0
function fresh() {
  dbCounter++
  return new IndexedDBStorage(`studytrack-backup-test-${dbCounter}`)
}

async function seed(repo: StorageRepository) {
  const s = await repo.createSubject({ name: 'Maths', category: 'specialite', color: '#38BDF8', targetAverage: 16 })
  const chap = await repo.createChapter({ subjectId: s.id, title: 'Suites', status: 'in_progress', startDate: '2026-01-05' })
  await repo.createNotion({ chapterId: chap.id, title: 'Limite', masteryLevel: 'learning' })
  await repo.createEvaluation({ subjectId: s.id, title: 'DS1', score: 14, maxScore: 20, coefficient: 2, type: 'DS', date: '2026-01-10', chapterId: chap.id })
  await repo.createRevisionSession({ subjectId: s.id, chapterId: chap.id, date: '2026-01-12', duration: 45, masteryBefore: 'discovered', masteryAfter: 'learning' })
  await repo.createObjective({ type: 'subject_average', subjectId: s.id, targetValue: 16 })
  await repo.saveSettings({ theme: 'dark', schoolYear: '2026-2027', dashboardPreferences: {}, calculationPreferences: { generalAverageMode: 'weighted', subjectWeights: { [s.id]: 3 } } })
  return { s, chap }
}

describe('sauvegarde : aller-retour', () => {
  it('export puis import dans une base vide, sans perte et avec les mêmes identifiants', async () => {
    const source = fresh()
    const { s, chap } = await seed(source)
    const file = JSON.parse(JSON.stringify(await exportBackup(source)))

    const target = fresh()
    const summary = await importBackup(target, file)
    expect(summary).toMatchObject({ subjects: 1, chapters: 1, notions: 1, evaluations: 1, revisionSessions: 1, objectives: 1 })

    expect((await target.getSubjects())[0].id).toBe(s.id)
    expect((await target.getChapters())[0].id).toBe(chap.id)
    expect(await target.getEvaluations()).toEqual(await source.getEvaluations())
    expect(await target.getNotions()).toEqual(await source.getNotions())
    expect(await target.getRevisionSessions()).toEqual(await source.getRevisionSessions())
    expect(await target.getObjectives()).toEqual(await source.getObjectives())
    expect(await target.getSettings()).toEqual(await source.getSettings())
  })

  it('l’import remplace les données existantes', async () => {
    const source = fresh()
    await seed(source)
    const file = JSON.parse(JSON.stringify(await exportBackup(source)))

    const target = fresh()
    await target.createSubject({ name: 'À remplacer', category: 'autre', color: '#fff' })
    await importBackup(target, file)
    const names = (await target.getSubjects()).map((x) => x.name)
    expect(names).toEqual(['Maths'])
  })

  it('une base vide s’exporte et se réimporte', async () => {
    const empty = fresh()
    const file = JSON.parse(JSON.stringify(await exportBackup(empty)))
    const target = fresh()
    await target.createSubject({ name: 'X', category: 'autre', color: '#fff' })
    await importBackup(target, file)
    expect(await target.getSubjects()).toHaveLength(0)
  })

  it('un export reste réimportable après suppression d’un chapitre (pas d’orphelins)', async () => {
    const source = fresh()
    const { chap } = await seed(source)
    await source.deleteChapter(chap.id)
    const file = JSON.parse(JSON.stringify(await exportBackup(source)))
    await expect(importBackup(fresh(), file)).resolves.toBeTruthy()
  })
})

describe('sauvegarde : refus sans toucher aux données', () => {
  async function expectUntouched(repo: StorageRepository) {
    const subjects = await repo.getSubjects()
    expect(subjects.map((x) => x.name)).toEqual(['Maths'])
    expect(await repo.getEvaluations()).toHaveLength(1)
    expect(await repo.getChapters()).toHaveLength(1)
  }

  it('fichier invalide : refusé, données existantes intactes', async () => {
    const repo = fresh()
    await seed(repo)
    await expect(importBackup(repo, { schemaVersion: 1, subjects: 'nope' })).rejects.toThrow()
    await expectUntouched(repo)
  })

  it('version inconnue : refusée, données existantes intactes', async () => {
    const repo = fresh()
    await seed(repo)
    const file = JSON.parse(JSON.stringify(await exportBackup(repo)))
    file.schemaVersion = 99
    await expect(importBackup(repo, file)).rejects.toThrow()
    await expectUntouched(repo)
  })

  it('chapitre vers une matière absente : refusé, données existantes intactes', async () => {
    const repo = fresh()
    await seed(repo)
    const file = JSON.parse(JSON.stringify(await exportBackup(repo)))
    file.chapters[0].subjectId = 'inconnue'
    await expect(importBackup(repo, file)).rejects.toThrow('incohérente')
    await expectUntouched(repo)
  })

  it('note négative : refusée, données existantes intactes', async () => {
    const repo = fresh()
    await seed(repo)
    const file = JSON.parse(JSON.stringify(await exportBackup(repo)))
    file.evaluations[0].score = -4
    await expect(importBackup(repo, file)).rejects.toThrow()
    await expectUntouched(repo)
  })

  it('échec en cours d’écriture : la transaction est annulée et la base reste inchangée', async () => {
    const repo = fresh()
    await seed(repo)
    const file = JSON.parse(JSON.stringify(await exportBackup(repo)))
    // Un enregistrement sans `id` fait échouer put() après que les clear() ont été demandés.
    const broken = { ...file, subjects: [{ name: 'sans id' }] }
    await expect(repo.replaceAll(broken)).rejects.toThrow()
    await expectUntouched(repo)
    expect((await repo.getSettings())?.schoolYear).toBe('2026-2027')
  })
})
