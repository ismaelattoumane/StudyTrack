import { useState, type ChangeEvent } from 'react'
import { Alert, Button, Card, ConfirmDialog } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { daysBetween } from '../../services/calculations'
import { exportBackup, importBackup, parseBackupText, summarizeBackup, type BackupFile, type BackupSummary } from '../../services/backup/backup'
import { downloadJson } from '../../utils/download'
import { errorMessage, todayDate } from '../../utils/forms'
import { formatDate, plural } from '../../utils/format'
import { getLastExportAt, resolveSettings } from '../../utils/settings'

const REMINDER_DAYS = 30

function describe(summary: BackupSummary): string {
  return [
    plural(summary.subjects, 'matière', 'matières'),
    plural(summary.evaluations, 'évaluation', 'évaluations'),
    plural(summary.chapters, 'chapitre', 'chapitres'),
    plural(summary.notions, 'notion', 'notions'),
    plural(summary.revisionSessions, 'séance de révision', 'séances de révision'),
    plural(summary.objectives, 'objectif', 'objectifs'),
  ].join(', ')
}

interface Props {
  /** Appelé après un import réussi (pour recharger les formulaires qui dépendent des réglages). */
  onImported: () => void
}

export function BackupSection({ onImported }: Props) {
  const { data, run } = useAppData()
  const [today] = useState(() => new Date().toISOString())
  const [pending, setPending] = useState<{ file: BackupFile; name: string } | null>(null)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const current = resolveSettings(data?.settings ?? null)
  const lastExport = getLastExportAt(current)
  const daysSinceExport = daysBetween(lastExport, today)
  const overdue = lastExport === null || daysSinceExport === null || daysSinceExport >= REMINDER_DAYS

  async function doExport() {
    setMessage(null)
    setBusy(true)
    try {
      const file = await exportBackup(storage)
      downloadJson(`studytrack-sauvegarde-${todayDate()}.json`, file)
      const err = await run(() =>
        storage.saveSettings({ ...current, dashboardPreferences: { ...current.dashboardPreferences, lastExportAt: new Date().toISOString() } })
      )
      setMessage(err ? { tone: 'error', text: err } : { tone: 'success', text: `Sauvegarde téléchargée (${describe(summarizeBackup(file))}).` })
    } catch (e) {
      setMessage({ tone: 'error', text: `Export impossible : ${errorMessage(e)}` })
    } finally {
      setBusy(false)
    }
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const f = input.files?.[0]
    if (!f) return
    setMessage(null)
    setPending(null)
    try {
      const parsed = parseBackupText(await f.text())
      setPending({ file: parsed, name: f.name })
    } catch (err) {
      setMessage({ tone: 'error', text: `Import refusé, vos données actuelles sont intactes. ${errorMessage(err)}.` })
    } finally {
      // permet de rechoisir le même fichier après une correction
      input.value = ''
    }
  }

  async function confirmImport() {
    if (!pending) return
    const file = pending.file
    setPending(null)
    setBusy(true)
    const err = await run(() => importBackup(storage, file))
    setBusy(false)
    if (err) {
      setMessage({ tone: 'error', text: `Import échoué, vos données actuelles sont intactes. ${err}` })
    } else {
      setMessage({ tone: 'success', text: `Sauvegarde importée : ${describe(summarizeBackup(file))}.` })
      onImported()
    }
  }

  return (
    <Card>
      <h2 className="font-medium">Sauvegarde et restauration</h2>
      <p className="mt-1 text-sm text-text-secondary">
        Vos données restent dans ce navigateur. Exportez-les régulièrement dans un fichier JSON : c’est votre seule copie de secours.
      </p>

      <div className="mt-4 space-y-3">
        {overdue && (
          <Alert tone="warning">
            {lastExport === null ? 'Vous n’avez encore jamais exporté vos données.' : `Dernière sauvegarde il y a plus de ${REMINDER_DAYS} jours (le ${formatDate(lastExport)}).`} Pensez à exporter.
          </Alert>
        )}
        {!overdue && lastExport && <p className="text-sm text-text-secondary">Dernière sauvegarde : {formatDate(lastExport)}.</p>}

        <div className="flex flex-wrap items-end gap-4">
          <Button onClick={doExport} disabled={busy}>Exporter mes données</Button>
          <div>
            <label htmlFor="backup-file" className="block text-sm font-medium text-text-secondary mb-1">Importer une sauvegarde (.json)</label>
            <input id="backup-file" type="file" accept="application/json,.json" onChange={onFile} disabled={busy} className="text-sm text-text-secondary" />
          </div>
        </div>

        {message && <Alert tone={message.tone}>{message.text}</Alert>}
      </div>

      <ConfirmDialog
        open={pending !== null}
        title="Remplacer toutes vos données ?"
        confirmLabel="Remplacer par cette sauvegarde"
        cancelLabel="Annuler, ne rien changer"
        onCancel={() => setPending(null)}
        onConfirm={confirmImport}
        message={
          pending && (
            <div className="space-y-2">
              <p>
                Le fichier « {pending.name} » (exporté le {formatDate(pending.file.exportedAt)}) contient : {describe(summarizeBackup(pending.file))}.
              </p>
              <p>
                <strong>Toutes les données actuelles seront remplacées</strong> et cette action est irréversible. Si elles sont importantes, annulez et exportez-les d’abord.
              </p>
            </div>
          )
        }
      />
    </Card>
  )
}
