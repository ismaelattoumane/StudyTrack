import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { storage } from '../../services/storageFactory'
import { subjectAverage, generalAverage, ranking } from '../../services/calculations'
import type { Subject, Evaluation, Chapter } from '../../types'
import { Card, EmptyState } from '../../components/ui'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts'

export function DashboardPage() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [evals, setEvals] = useState<Evaluation[]>([])
  const [chapters, setChapters] = useState<Chapter[]>([])

  useEffect(() => {
    ;(async () => {
      setSubjects(await storage.getSubjects())
      setEvals(await storage.getEvaluations())
      setChapters(await storage.getChapters())
    })()
  }, [])

  const avgs = subjects.map((s) => ({ subjectId: s.id, name: s.name, average: subjectAverage(evals.filter((e) => e.subjectId === s.id)), category: s.category }))
  const gen = generalAverage(avgs, 'simple')
  const rk = ranking(avgs)
  const recent = [...evals].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
  const toReview = chapters.filter((c) => c.status === 'to_review')

  if (subjects.length === 0) {
    return <EmptyState title="Aucune donnée" description="Commencez par ajouter une matière." actionLabel="Matières" onAction={() => (window.location.href = '/subjects')} />
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <div className="grid gap-4 md:grid-cols-4">
        <Card><p className="text-text-secondary text-sm">Moyenne générale</p><p className="text-2xl font-semibold">{gen !== null ? gen.toFixed(2) : '—'}</p></Card>
        <Card><p className="text-text-secondary text-sm">Matières</p><p className="text-2xl font-semibold">{subjects.length}</p></Card>
        <Card><p className="text-text-secondary text-sm">Évaluations</p><p className="text-2xl font-semibold">{evals.length}</p></Card>
        <Card><p className="text-text-secondary text-sm">Chapitres à revoir</p><p className="text-2xl font-semibold">{toReview.length}</p></Card>
      </div>
      <Card>
        <h2 className="font-medium mb-3">Classement des matières</h2>
        {rk.length === 0 ? <EmptyState title="Pas de notes" /> : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={rk}>
              <XAxis dataKey="name" stroke="#94A3B8" />
              <YAxis stroke="#94A3B8" domain={[0, 20]} />
              <Tooltip />
              <Bar dataKey="average" fill="#38BDF8" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="font-medium mb-3">Dernières évaluations</h2>
          {recent.length === 0 ? <EmptyState title="Aucune évaluation" /> : (
            <ul className="space-y-2 text-sm">
              {recent.map((e) => (
                <li key={e.id} className="flex justify-between border-b border-border pb-1">
                  <span>{e.title}</span>
                  <span>{e.score !== null ? `${e.score}/${e.maxScore}` : '—'}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="font-medium mb-3">Chapitres à revoir</h2>
          {toReview.length === 0 ? <EmptyState title="Aucun" /> : (
            <ul className="space-y-2 text-sm">
              {toReview.map((c) => (
                <li key={c.id}>{c.title}</li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
