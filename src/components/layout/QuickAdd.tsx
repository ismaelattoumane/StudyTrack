import { useState } from 'react'
import { Modal } from '../ui'
import { useAppData } from '../../hooks/useAppData'
import { readableTextColor } from '../../utils/colors'
import { EvaluationFormModal } from '../../features/subjects/EvaluationFormModal'
import { RevisionFormModal } from '../../features/revisions/RevisionFormModal'
import { ExamFormModal } from '../../features/planning/ExamFormModal'

type Step = { kind: 'closed' } | { kind: 'menu' } | { kind: 'pick'; then: 'note' | 'revision' } | { kind: 'note'; subjectId: string } | { kind: 'revision'; subjectId: string } | { kind: 'exam' }

const BIG = 'min-h-14 w-full pop rounded-2xl px-4 py-3 text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-accent'

/** Bouton « + » flottant : ajouter une note, une révision ou une évaluation à venir en 2 clics. */
export function QuickAdd() {
  const { data } = useAppData()
  const [step, setStep] = useState<Step>({ kind: 'closed' })
  const close = () => setStep({ kind: 'closed' })
  const subjects = data ? data.subjects.filter((s) => !s.isArchived) : []
  if (!data || subjects.length === 0) return null

  const chosen = step.kind === 'note' || step.kind === 'revision' ? subjects.find((s) => s.id === step.subjectId) : undefined

  return (
    <>
      <button
        type="button"
        onClick={() => setStep({ kind: 'menu' })}
        aria-label="Ajouter"
        className="fixed bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] right-4 z-40 flex h-16 w-16 items-center justify-center rounded-full gradient-fun pop text-4xl font-bold text-bg shadow-xl focus:outline-none focus:ring-2 focus:ring-text md:bottom-8 md:right-8"
      >
        +
      </button>

      <Modal open={step.kind === 'menu'} title="Ajouter" onClose={close}>
        <div className="grid gap-3">
          <button type="button" className={`${BIG} bg-surface text-text border border-border`} onClick={() => setStep({ kind: 'pick', then: 'note' })}>📝 Une note</button>
          <button type="button" className={`${BIG} bg-surface text-text border border-border`} onClick={() => setStep({ kind: 'pick', then: 'revision' })}>✏️ Une révision</button>
          <button type="button" className={`${BIG} bg-surface text-text border border-border`} onClick={() => setStep({ kind: 'exam' })}>🗓️ Une éval à venir</button>
        </div>
      </Modal>

      <Modal open={step.kind === 'pick'} title="Quelle matière ?" onClose={close}>
        <div className="grid gap-3 sm:grid-cols-2">
          {subjects.map((s) => (
            <button
              key={s.id}
              type="button"
              className={BIG}
              style={{ backgroundColor: s.color, color: readableTextColor(s.color) }}
              onClick={() => step.kind === 'pick' && setStep({ kind: step.then, subjectId: s.id })}
            >
              {s.name}
            </button>
          ))}
        </div>
      </Modal>

      {step.kind === 'note' && chosen && (
        <EvaluationFormModal subject={chosen} chapters={data.chapters.filter((c) => c.subjectId === chosen.id)} evaluation={null} onClose={close} />
      )}
      {step.kind === 'revision' && chosen && (
        <RevisionFormModal subjects={subjects} chapters={data.chapters} defaultSubjectId={chosen.id} onClose={close} />
      )}
      {step.kind === 'exam' && <ExamFormModal subjects={subjects} exam={null} onSaved={close} onClose={close} />}
    </>
  )
}
