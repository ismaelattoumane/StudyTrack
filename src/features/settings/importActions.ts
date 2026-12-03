import { exportBackup, importBackup } from '../../services/backup/backup'
import type { StorageRepository } from '../../services/storage'
import { planEvaluationImport, type ImportedEvaluation, type SubjectChoice } from '../../services/pronoteImport'
import { SUBJECT_COLORS } from '../../utils/colors'
import { plural } from '../../utils/format'

const COLORS = SUBJECT_COLORS.map((c) => c.value)

export type EvaluationImportResult = ReturnType<typeof planEvaluationImport>

export interface EvaluationImportOptions {
  includeUngraded: boolean
  createChapters: boolean
}

/** Importe les évaluations en une opération atomique, à partir des données les plus récentes. Lève une Error si l'import échoue. */
export async function importEvaluations(
  storage: StorageRepository,
  rows: ImportedEvaluation[],
  mapping: Record<string, SubjectChoice>,
  options: EvaluationImportOptions
): Promise<EvaluationImportResult> {
  const fresh = await exportBackup(storage)
  const result = planEvaluationImport(fresh, rows, mapping, options, () => crypto.randomUUID(), new Date().toISOString(), COLORS)
  await importBackup(storage, result.file)
  return result
}

export function summarizeEvaluationImport(result: EvaluationImportResult): string {
  return (
    `${plural(result.evaluationsAdded, 'nouvelle évaluation importée', 'nouvelles évaluations importées')}` +
    (result.subjectsCreated ? `, ${plural(result.subjectsCreated, 'matière créée', 'matières créées')}` : '') +
    (result.chaptersCreated ? `, ${plural(result.chaptersCreated, 'chapitre créé', 'chapitres créés')}` : '') +
    (result.duplicates ? `, ${plural(result.duplicates, 'déjà connue (ignorée)', 'déjà connues (ignorées)')}` : '') +
    '.'
  )
}
