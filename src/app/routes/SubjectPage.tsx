import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { storage } from '../../services/storageFactory'
import { subjectAverage, chapterProgress, notionMastery } from '../../services/calculations'
import type { Subject, Evaluation, Chapter, Notion } from '../../types'
import { Button, Card, Badge, EmptyState } from '../../components/ui'

export function SubjectPage() {
  const { id } = useParams()
  const [subject, setSubject] = useState<Subject | null>(null)
  const [tab, setTab] = useState<'notes' | 'chapters' | 'notions' | 'stats'>('notes')
  const [evals, setEvals] = useState<Evaluation[]>([])
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [notions, setNotions] = useState<Notion[]>([])

  async function load() {
    if (!id) return
    const s = await storage.getSubject(id)
    setSubject(s)
    setEvals(await storage.getEvaluationsBySubject(id))
    const ch = await storage.getChaptersBySubject(id)
    setChapters(ch)
    const allN: Notion[] = []
    for (const c of ch) allN.push(...(await storage.getNotionsByChapter(c.id)))
    setNotions(allN)
  }
  useEffect(() => { (async()=>{await load()})() }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!subject) return <EmptyState title="Matière introuvable" />

  const avg = subjectAverage(evals)
  const cp = chapterProgress(chapters)

  return (
    <div>
      <Link to="/subjects" className="text-sm text-text-secondary">← Matières</Link>
      <div className="mt-2 mb-6">
        <h1 className="text-2xl font-semibold">{subject.name}</h1>
        <p className="text-text-secondary">Moyenne: {avg !== null ? avg.toFixed(2) : '—'} / Objectif: {subject.targetAverage ?? '—'} / Chapitres terminés: {cp.done}/{cp.total}</p>
      </div>
      <div className="flex gap-2 mb-6">
        {(['notes', 'chapters', 'notions', 'stats'] as const).map((t) => (
          <Button key={t} variant={tab === t ? 'primary' : 'ghost'} size="sm" onClick={() => setTab(t)}>{t}</Button>
        ))}
      </div>
      {tab === 'notes' && (
        <Card>
          {evals.length === 0 ? <EmptyState title="Aucune évaluation" /> : (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-text-secondary"><th>Titre</th><th>Note</th><th>Coef</th><th>Date</th></tr></thead>
              <tbody>
                {evals.map((e) => (
                  <tr key={e.id} className="border-t border-border">
                    <td className="py-2">{e.title}</td>
                    <td>{e.score !== null ? `${e.score}/${e.maxScore}` : '—'}</td>
                    <td>{e.coefficient}</td>
                    <td>{e.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
      {tab === 'chapters' && (
        <Card>
          {chapters.length === 0 ? <EmptyState title="Aucun chapitre" /> : (
            <ul className="space-y-2">
              {chapters.map((c) => (
                <li key={c.id} className="flex items-center justify-between">
                  <span>{c.title}</span>
                  <Badge>{c.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      {tab === 'notions' && (
        <Card>
          {notions.length === 0 ? <EmptyState title="Aucune notion" /> : (
            <ul className="space-y-2">
              {notions.map((n) => (
                <li key={n.id} className="flex items-center justify-between">
                  <span>{n.title}</span>
                  <Badge>{n.masteryLevel}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      {tab === 'stats' && (
        <Card>
          <p>Progression chapitres: {cp.done}/{cp.total}</p>
          <p>Notions maîtrisées: {notionMastery(notions).byLevel.mastered}</p>
        </Card>
      )}
    </div>
  )
}
