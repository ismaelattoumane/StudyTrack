import { useState } from 'react'
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, Select } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { acquiredNotions, notionMastery } from '../../services/calculations'
import type { Chapter, MasteryLevel, Notion } from '../../types'
import { MASTERY_LABELS, MASTERY_VARIANTS, optionsOf } from '../../utils/labels'
import { formatDate } from '../../utils/format'
import { todayDate } from '../../utils/forms'
import { NotionFormModal } from './NotionFormModal'

interface Props {
  chapters: Chapter[]
  notions: Notion[]
}

export function NotionsTab({ chapters, notions }: Props) {
  const { run } = useAppData()
  const [form, setForm] = useState<Notion | 'new' | null>(null)
  const [toDelete, setToDelete] = useState<Notion | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [chapterFilter, setChapterFilter] = useState('')
  const [levelFilter, setLevelFilter] = useState<MasteryLevel | ''>('')
  const [gapsOnly, setGapsOnly] = useState(false)

  const chapterTitle = new Map(chapters.map((c) => [c.id, c.title]))
  const mastery = notionMastery(notions)
  const acquiredIds = new Set(acquiredNotions(notions).map((n) => n.id))
  const gapCount = notions.length - acquiredIds.size

  const visible = notions.filter((n) => {
    if (chapterFilter && n.chapterId !== chapterFilter) return false
    if (levelFilter && n.masteryLevel !== levelFilter) return false
    if (gapsOnly && acquiredIds.has(n.id)) return false
    return true
  })

  async function changeLevel(notion: Notion, masteryLevel: MasteryLevel) {
    setActionError(await run(() => storage.updateNotion(notion.id, { masteryLevel })))
  }

  async function markReviewed(notion: Notion) {
    setActionError(await run(() => storage.updateNotion(notion.id, { lastReviewedAt: todayDate() })))
  }

  async function confirmDelete() {
    if (!toDelete) return
    const id = toDelete.id
    setToDelete(null)
    setActionError(await run(() => storage.deleteNotion(id)))
  }

  if (chapters.length === 0) {
    return (
      <Card>
        <EmptyState title="Aucun chapitre" description="Les notions sont rattachées à un chapitre : ajoutez d’abord un chapitre dans l’onglet Chapitres." />
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">
          {mastery.total} notion{mastery.total > 1 ? 's' : ''} · {mastery.byLevel.acquired + mastery.byLevel.mastered} acquise{mastery.byLevel.acquired + mastery.byLevel.mastered > 1 ? 's' : ''} ou maîtrisée
          {mastery.byLevel.acquired + mastery.byLevel.mastered > 1 ? 's' : ''} · <strong className="text-text">{gapCount} lacune{gapCount > 1 ? 's' : ''}</strong> à combler
        </p>
        <Button onClick={() => setForm('new')}>Ajouter une notion</Button>
      </div>

      {actionError && <Alert tone="error">{actionError}</Alert>}

      {notions.length > 0 && (
        <Card>
          <div className="grid gap-3 sm:grid-cols-3 items-end">
            <Select label="Chapitre" value={chapterFilter} onChange={(e) => setChapterFilter(e.target.value)} options={[{ value: '', label: 'Tous' }, ...chapters.map((c) => ({ value: c.id, label: c.title }))]} />
            <Select label="Niveau" value={levelFilter} onChange={(e) => setLevelFilter(e.target.value as MasteryLevel | '')} options={[{ value: '', label: 'Tous' }, ...optionsOf(MASTERY_LABELS)]} />
            <label className="flex items-center gap-2 text-sm text-text pb-2">
              <input type="checkbox" checked={gapsOnly} onChange={(e) => setGapsOnly(e.target.checked)} />
              Lacunes seulement (non acquises)
            </label>
          </div>
        </Card>
      )}

      {notions.length === 0 ? (
        <Card>
          <EmptyState title="Aucune notion" description="Ajoutez les notions à connaître dans chaque chapitre." actionLabel="Ajouter une notion" onAction={() => setForm('new')} />
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState title="Aucune notion ne correspond aux filtres" />
        </Card>
      ) : (
        <ul className="space-y-3">
          {visible.map((n) => (
            <li key={n.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-medium">{n.title}</h3>
                    {n.description && <p className="mt-1 text-sm text-text-secondary">{n.description}</p>}
                    <p className="mt-1 text-xs text-text-secondary">
                      {chapterTitle.get(n.chapterId) ?? 'Chapitre inconnu'} · {n.lastReviewedAt ? `dernière révision le ${formatDate(n.lastReviewedAt)}` : 'jamais révisée'}
                    </p>
                    {n.comment && <p className="mt-1 text-xs italic text-text-secondary">{n.comment}</p>}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Badge variant={MASTERY_VARIANTS[n.masteryLevel]}>{MASTERY_LABELS[n.masteryLevel]}</Badge>
                    {!acquiredIds.has(n.id) && <Badge variant="warning">Lacune</Badge>}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <label className="text-sm text-text-secondary" htmlFor={`level-${n.id}`}>Niveau</label>
                  <select
                    id={`level-${n.id}`}
                    value={n.masteryLevel}
                    onChange={(e) => changeLevel(n, e.target.value as MasteryLevel)}
                    className="rounded-md border border-border bg-bg px-2 py-1 text-sm text-text focus:border-accent focus:ring-1 focus:ring-accent focus:outline-none"
                  >
                    {optionsOf(MASTERY_LABELS).map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                  <Button size="sm" variant="secondary" onClick={() => markReviewed(n)} aria-label={`Marquer ${n.title} comme révisée aujourd’hui`}>Révisée aujourd’hui</Button>
                  <Button size="sm" variant="secondary" onClick={() => setForm(n)} aria-label={`Modifier ${n.title}`}>Modifier</Button>
                  <Button size="sm" variant="danger" onClick={() => setToDelete(n)} aria-label={`Supprimer ${n.title}`}>Supprimer</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {form !== null && (
        <NotionFormModal
          key={form === 'new' ? 'new' : form.id}
          chapters={chapters}
          notion={form === 'new' ? null : form}
          defaultChapterId={chapterFilter || undefined}
          onClose={() => setForm(null)}
        />
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer la notion ?"
        message={toDelete ? `« ${toDelete.title} » sera supprimée définitivement.` : ''}
        confirmLabel="Supprimer"
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
