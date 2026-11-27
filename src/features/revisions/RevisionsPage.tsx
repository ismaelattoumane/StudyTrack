import { useEffect, useState } from 'react'
import { storage } from '../../services/storageFactory'
import type { Subject, Chapter, Notion, RevisionSession } from '../../types'
import { Button, Card, EmptyState } from '../../components/ui'

export function RevisionsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [notions, setNotions] = useState<Notion[]>([])
  const [sessions, setSessions] = useState<RevisionSession[]>([])
  const [formOpen, setFormOpen] = useState(false)

  useEffect(() => {
    ;(async () => {
      setSubjects(await storage.getSubjects())
      setChapters(await storage.getChapters())
      const allN: Notion[] = []
      for (const c of await storage.getChapters()) allN.push(...(await storage.getNotionsByChapter(c.id)))
      setNotions(allN)
      setSessions(await storage.getRevisionSessions())
    })()
  }, [])

  const toReviewChapters = chapters.filter((c) => c.status === 'to_review')
  const weakNotions = notions.filter((n) => n.masteryLevel !== 'mastered' && n.masteryLevel !== 'acquired')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Révisions</h1>
        <Button onClick={() => setFormOpen(true)}>Nouvelle séance</Button>
      </div>
      <Card>
        <h2 className="font-medium mb-3">Chapitres à revoir</h2>
        {toReviewChapters.length === 0 ? <EmptyState title="Aucun" /> : (
          <ul className="space-y-1 text-sm">{toReviewChapters.map((c) => <li key={c.id}>{c.title}</li>)}</ul>
        )}
      </Card>
      <Card>
        <h2 className="font-medium mb-3">Notions non maîtrisées</h2>
        {weakNotions.length === 0 ? <EmptyState title="Aucune" /> : (
          <ul className="space-y-1 text-sm">{weakNotions.map((n) => <li key={n.id}>{n.title}</li>)}</ul>
        )}
      </Card>
      <Card>
        <h2 className="font-medium mb-3">Historique des séances</h2>
        {sessions.length === 0 ? <EmptyState title="Aucune séance" /> : (
          <ul className="space-y-1 text-sm">{sessions.map((s) => <li key={s.id}>{s.date} — {s.duration ?? 0} min</li>)}</ul>
        )}
      </Card>
      {formOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center">
          <Card>
            <p className="text-text-secondary">Formulaire de séance (à compléter)</p>
            <Button onClick={() => setFormOpen(false)}>Fermer</Button>
          </Card>
        </div>
      )}
    </div>
  )
}
