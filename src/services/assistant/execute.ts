import type { StorageRepository } from '../storage'
import { checkItemPlacement } from '../planner'
import type { Resolved } from './actions'

export type Undo = () => Promise<void>

async function planner(storage: StorageRepository) {
  const p = await storage.getPlanner()
  if (!p) throw new Error('Planning introuvable')
  return p
}

/** Applique une action validée par l'élève. Renvoie la fonction qui l'annule. Les données sont relues juste avant d'écrire. */
export async function executeResolved(r: Resolved, storage: StorageRepository): Promise<Undo> {
  switch (r.kind) {
    case 'move': {
      const p = await planner(storage)
      const item = p.planItems.find((i) => i.id === r.itemId)
      if (!item) throw new Error('La séance n’existe plus')
      const exam = p.exams.find((e) => e.id === item.examId)
      const problem = checkItemPlacement({ id: item.id, ...r.after }, p.schedule, p.planItems, exam?.date ?? null)
      if (problem) throw new Error(problem)
      const before = { ...item }
      await storage.savePlanner({ ...p, planItems: p.planItems.map((i) => (i.id === item.id ? { ...i, ...r.after, status: i.status === 'done' ? ('done' as const) : ('accepted' as const) } : i)) })
      return async () => {
        const cur = await planner(storage)
        await storage.savePlanner({ ...cur, planItems: cur.planItems.map((i) => (i.id === before.id ? before : i)) })
      }
    }
    case 'delete_item': {
      const p = await planner(storage)
      const item = p.planItems.find((i) => i.id === r.itemId)
      if (!item) throw new Error('La séance n’existe plus')
      await storage.savePlanner({ ...p, planItems: p.planItems.filter((i) => i.id !== item.id) })
      return async () => {
        const cur = await planner(storage)
        if (cur.planItems.some((i) => i.id === item.id)) return
        await storage.savePlanner({ ...cur, planItems: [...cur.planItems, item] })
      }
    }
    case 'log_revision': {
      const created = await storage.createRevisionSession(r.input)
      return () => storage.deleteRevisionSession(created.id)
    }
    case 'add_evaluation': {
      const created = await storage.createEvaluation(r.input)
      return () => storage.deleteEvaluation(created.id)
    }
    case 'add_exam': {
      const p = await planner(storage)
      const exam = { ...r.exam, id: crypto.randomUUID() }
      await storage.savePlanner({ ...p, exams: [...p.exams, exam] })
      return async () => {
        const cur = await planner(storage)
        await storage.savePlanner({ ...cur, exams: cur.exams.filter((e) => e.id !== exam.id), planItems: cur.planItems.filter((i) => i.examId !== exam.id) })
      }
    }
  }
}
