import { useState, type FormEvent } from 'react'
import { Alert, Button, Input, Modal } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { checkItemPlacement } from '../../services/planner'
import type { PlanItem, UpcomingExam } from '../../types/planner'

interface Props {
  item: PlanItem
  exam: UpcomingExam
  onClose: () => void
}

/** Modification manuelle d'une séance : refusée si elle chevauche un cours ou une autre séance. */
export function PlanItemModal({ item, exam, onClose }: Props) {
  const { data, run } = useAppData()
  const [date, setDate] = useState(item.date)
  const [start, setStart] = useState(item.start)
  const [end, setEnd] = useState(item.end)
  const [error, setError] = useState<string | null>(null)

  if (!data) return null

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!data) return
    const problem = checkItemPlacement({ id: item.id, date, start, end }, data.planner.schedule, data.planner.planItems, exam.date)
    if (problem) {
      setError(problem)
      return
    }
    setError(null)
    const next = {
      ...data.planner,
      // une séance modifiée par l'utilisateur est considérée comme acceptée
      planItems: data.planner.planItems.map((i) => (i.id === item.id ? { ...i, date, start, end, status: i.status === 'done' ? 'done' as const : 'accepted' as const } : i)),
    }
    const err = await run(() => storage.savePlanner(next))
    if (err) setError(err)
    else onClose()
  }

  return (
    <Modal open title="Modifier la séance" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Début" type="time" value={start} onChange={(e) => setStart(e.target.value)} required />
          <Input label="Fin" type="time" value={end} onChange={(e) => setEnd(e.target.value)} required />
        </div>
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
          <Button type="submit">Enregistrer</Button>
        </div>
      </form>
    </Modal>
  )
}
