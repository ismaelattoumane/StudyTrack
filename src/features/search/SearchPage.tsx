import { Link, useSearchParams } from 'react-router-dom'
import { Badge, Card, EmptyState, LoadingState } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { CHAPTER_STATUS_LABELS, MASTERY_LABELS, MASTERY_VARIANTS } from '../../utils/labels'
import { plural } from '../../utils/format'
import { matchesQuery } from '../../utils/search'

export function SearchPage() {
  const { data, error } = useAppData()
  const [params] = useSearchParams()
  const query = (params.get('q') ?? '').trim()

  if (!data) return <LoadingState error={error} />

  const subjectById = new Map(data.subjects.map((s) => [s.id, s]))
  const chapterById = new Map(data.chapters.map((c) => [c.id, c]))

  const subjects = query === '' ? [] : data.subjects.filter((s) => matchesQuery(query, s.name))
  const chapters = query === '' ? [] : data.chapters.filter((c) => matchesQuery(query, c.title, c.description))
  const notions = query === '' ? [] : data.notions.filter((n) => matchesQuery(query, n.title, n.description, n.comment))
  const total = subjects.length + chapters.length + notions.length

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Recherche</h1>
      {query === '' ? (
        <Card>
          <EmptyState title="Saisissez une recherche" description="Utilisez le champ de recherche du menu pour trouver une matière, un chapitre ou une notion." />
        </Card>
      ) : total === 0 ? (
        <Card>
          <EmptyState title="Aucun résultat" description={`Rien ne correspond à « ${query} ».`} />
        </Card>
      ) : (
        <>
          <p className="text-sm text-text-secondary" role="status">
            {plural(total, 'résultat', 'résultats')} pour « {query} »
          </p>

          {subjects.length > 0 && (
            <Card>
              <h2 className="font-medium mb-3">Matières ({subjects.length})</h2>
              <ul className="space-y-2 text-sm">
                {subjects.map((s) => (
                  <li key={s.id} className="flex items-center gap-2">
                    <Link to={`/subjects/${s.id}`} className="text-accent hover:underline">{s.name}</Link>
                    {s.isArchived && <Badge variant="default">Archivée</Badge>}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {chapters.length > 0 && (
            <Card>
              <h2 className="font-medium mb-3">Chapitres ({chapters.length})</h2>
              <ul className="space-y-2 text-sm">
                {chapters.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-2">
                    <Link to={`/subjects/${c.subjectId}`} className="text-accent hover:underline">{c.title}</Link>
                    <span className="text-text-secondary">· {subjectById.get(c.subjectId)?.name ?? '—'}</span>
                    <span className="text-text-secondary">· {CHAPTER_STATUS_LABELS[c.status]}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {notions.length > 0 && (
            <Card>
              <h2 className="font-medium mb-3">Notions ({notions.length})</h2>
              <ul className="space-y-2 text-sm">
                {notions.map((n) => {
                  const ch = chapterById.get(n.chapterId)
                  return (
                    <li key={n.id} className="flex flex-wrap items-center gap-2">
                      {ch ? <Link to={`/subjects/${ch.subjectId}`} className="text-accent hover:underline">{n.title}</Link> : <span>{n.title}</span>}
                      <span className="text-text-secondary">· {ch ? `${ch.title} · ${subjectById.get(ch.subjectId)?.name ?? '—'}` : 'chapitre inconnu'}</span>
                      <Badge variant={MASTERY_VARIANTS[n.masteryLevel]}>{MASTERY_LABELS[n.masteryLevel]}</Badge>
                    </li>
                  )
                })}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
