import { useState } from 'react'
import { Alert, Button, Input, Modal, Select } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { exportBackup, importBackup, SCHEMA_VERSION, type BackupFile } from '../../services/backup/backup'
import { autoMapSubjects, planEvaluationImport, type EvaluationsParse, type SubjectChoice } from '../../services/pronoteImport'
import type { SubjectCategory } from '../../types'
import { SUBJECT_COLORS } from '../../utils/colors'
import { CATEGORY_LABELS, optionsOf } from '../../utils/labels'
import { plural } from '../../utils/format'

const CREATE = '__create__'

interface Props {
  parsed: EvaluationsParse
  onClose: () => void
  onDone: (message: string) => void
}

const COLORS = SUBJECT_COLORS.map((c) => c.value)

export function EvaluationsImportModal({ parsed, onClose, onDone }: Props) {
  const { data, run } = useAppData()
  const rawNames = [...new Set(parsed.rows.map((r) => r.subjectRaw))]
  const [mapping, setMapping] = useState<Record<string, SubjectChoice>>(() => autoMapSubjects(rawNames, data?.subjects ?? []))
  const [includeUngraded, setIncludeUngraded] = useState(false)
  const [createChapters, setCreateChapters] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!data) return null

  // Aperçu calculé sur les données affichées ; l'import réel relit les données fraîches.
  const current: BackupFile = {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: '',
    subjects: data.subjects,
    evaluations: data.evaluations,
    chapters: data.chapters,
    notions: data.notions,
    revisionSessions: data.revisionSessions,
    objectives: data.objectives,
    settings: data.settings,
    planner: data.planner,
  }
  let preview: ReturnType<typeof planEvaluationImport> | null = null
  let previewError: string | null = null
  try {
    let n = 0
    preview = planEvaluationImport(current, parsed.rows, mapping, { includeUngraded, createChapters }, () => `preview-${++n}`, '', COLORS)
  } catch (e) {
    previewError = e instanceof Error ? e.message : String(e)
  }

  const assumedMax = parsed.rows.filter((r) => r.maxAssumed && r.score !== null).length
  const assumedCoef = parsed.rows.filter((r) => r.coefficientAssumed).length

  function setChoice(raw: string, choice: SubjectChoice) {
    setMapping((m) => ({ ...m, [raw]: choice }))
  }

  async function confirm() {
    setError(null)
    setBusy(true)
    try {
      const fresh = await exportBackup(storage)
      const result = planEvaluationImport(fresh, parsed.rows, mapping, { includeUngraded, createChapters }, () => crypto.randomUUID(), new Date().toISOString(), COLORS)
      const err = await run(() => importBackup(storage, result.file))
      if (err) {
        setError(`Import échoué, vos données sont intactes. ${err}`)
        return
      }
      onDone(
        `${plural(result.evaluationsAdded, 'évaluation importée', 'évaluations importées')}` +
          (result.subjectsCreated ? `, ${plural(result.subjectsCreated, 'matière créée', 'matières créées')}` : '') +
          (result.chaptersCreated ? `, ${plural(result.chaptersCreated, 'chapitre créé', 'chapitres créés')}` : '') +
          (result.duplicates ? `, ${plural(result.duplicates, 'doublon ignoré', 'doublons ignorés')}` : '') +
          '.'
      )
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open title="Importer les évaluations" onClose={onClose} className="max-w-2xl">
      <div className="space-y-5">
        <p className="text-sm text-text-secondary">
          {plural(parsed.rows.length, 'ligne lue', 'lignes lues')}. Indiquez à quelle matière correspond chaque nom du fichier.
        </p>

        <div className="space-y-4">
          {rawNames.map((raw) => {
            const choice = mapping[raw]
            return (
              <div key={raw} className="rounded-md border border-border p-3 space-y-3">
                <Select
                  label={`« ${raw} » correspond à…`}
                  value={choice?.kind === 'existing' ? choice.subjectId : CREATE}
                  onChange={(e) =>
                    setChoice(raw, e.target.value === CREATE ? autoMapSubjects([raw], [])[raw]! : { kind: 'existing', subjectId: e.target.value })
                  }
                  options={[{ value: CREATE, label: 'Créer une nouvelle matière' }, ...data.subjects.map((s) => ({ value: s.id, label: s.name }))]}
                />
                {choice?.kind === 'create' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input label="Nom de la matière" value={choice.name} onChange={(e) => setChoice(raw, { ...choice, name: e.target.value })} />
                    <Select
                      label="Catégorie"
                      value={choice.category}
                      onChange={(e) => setChoice(raw, { ...choice, category: e.target.value as SubjectCategory })}
                      options={optionsOf(CATEGORY_LABELS)}
                    />
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-text-secondary mb-1">Options</legend>
          <label className="flex min-h-9 items-center gap-2 text-sm">
            <input type="checkbox" checked={createChapters} onChange={(e) => setCreateChapters(e.target.checked)} />
            Créer les chapitres cités dans le fichier
          </label>
          <label className="flex min-h-9 items-center gap-2 text-sm">
            <input type="checkbox" checked={includeUngraded} onChange={(e) => setIncludeUngraded(e.target.checked)} />
            Importer aussi les évaluations sans note (elles ne comptent pas dans les moyennes)
          </label>
        </fieldset>

        {(assumedMax > 0 || assumedCoef > 0) && (
          <Alert tone="info">
            {assumedMax > 0 && <p>{plural(assumedMax, 'évaluation', 'évaluations')} sans barème dans le fichier : « sur 20 » est supposé.</p>}
            {assumedCoef > 0 && <p>{plural(assumedCoef, 'évaluation', 'évaluations')} sans coefficient : le coefficient 1 est utilisé. Vous pourrez les corriger ensuite.</p>}
          </Alert>
        )}

        {parsed.skipped.length > 0 && (
          <details className="text-sm text-text-secondary">
            <summary className="cursor-pointer">{plural(parsed.skipped.length, 'ligne ignorée', 'lignes ignorées')}</summary>
            <ul className="mt-2 list-disc pl-5">
              {parsed.skipped.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </details>
        )}

        {previewError ? (
          <Alert tone="warning">{previewError}</Alert>
        ) : (
          preview && (
            <Alert tone="success">
              <p>
                {plural(preview.evaluationsAdded, 'évaluation sera ajoutée', 'évaluations seront ajoutées')}
                {preview.subjectsCreated ? `, ${plural(preview.subjectsCreated, 'matière créée', 'matières créées')}` : ''}
                {preview.chaptersCreated ? `, ${plural(preview.chaptersCreated, 'chapitre créé', 'chapitres créés')}` : ''}.
              </p>
              {preview.duplicates > 0 && <p>{plural(preview.duplicates, 'évaluation déjà présente ignorée', 'évaluations déjà présentes ignorées')}.</p>}
              {preview.skippedUngraded > 0 && <p>{plural(preview.skippedUngraded, 'évaluation sans note ignorée', 'évaluations sans note ignorées')}.</p>}
            </Alert>
          )
        )}

        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
          <Button type="button" onClick={() => void confirm()} disabled={busy || previewError !== null || (preview?.evaluationsAdded ?? 0) === 0}>
            {busy ? 'Import…' : 'Importer'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
