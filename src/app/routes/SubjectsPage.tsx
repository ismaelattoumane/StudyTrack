import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { storage } from '../../services/storageFactory'
import { subjectSchema } from '../../types/schemas'
import type { Subject } from '../../types'
import type { SubjectInput } from '../../types/schemas'
import { Button, Card, Input, Select, Modal, Badge, EmptyState, ConfirmDialog } from '../../components/ui'

export function SubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<SubjectInput>({ name: '', category: 'tronc', color: '#38BDF8' })
  const [errors, setErrors] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [impact, setImpact] = useState<string>('')

  async function load() { setSubjects(await storage.getSubjects()) }
  useEffect(() => { (async()=>{await load()})() }, [])

  async function create() {
    const parsed = subjectSchema.safeParse(form)
    if (!parsed.success) { setErrors(parsed.error.issues[0].message); return }
    await storage.createSubject(parsed.data)
    setOpen(false); setForm({ name: '', category: 'tronc', color: '#38BDF8' }); setErrors(null); load()
  }

  async function remove(id: string) {
    const imp = await storage.deleteSubject(id)
    setConfirmId(null); load()
    setImpact(`Supprimé: ${imp.evaluations} éval, ${imp.chapters} chap`)
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Matières</h1>
        <Button onClick={() => setOpen(true)}>Ajouter</Button>
      </div>
      {impact && <p className="text-sm text-text-secondary mb-4">{impact}</p>}
      {subjects.length === 0 ? (
        <EmptyState title="Aucune matière" description="Ajoutez votre première matière." actionLabel="Ajouter" onAction={() => setOpen(true)} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {subjects.map((s) => (
            <Card key={s.id}>
              <div className="flex items-center justify-between">
                <Link to={`/subjects/${s.id}`} className="font-medium text-accent">{s.name}</Link>
                <Badge>{s.category}</Badge>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <span className="inline-block w-4 h-4 rounded" style={{ backgroundColor: s.color }} />
                <span className="text-sm text-text-secondary">Objectif: {s.targetAverage ?? '—'}</span>
              </div>
              <div className="mt-4">
                <Button variant="danger" size="sm" onClick={() => setConfirmId(s.id)}>Supprimer</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Modal open={open} title="Nouvelle matière" onClose={() => setOpen(false)}>
        <div className="space-y-3">
          <Input label="Nom" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <Select label="Catégorie" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Subject['category'] })} options={[
            { value: 'specialite', label: 'Spécialité' },
            { value: 'tronc', label: 'Tronc commun' },
            { value: 'option', label: 'Option' },
            { value: 'autre', label: 'Autre' },
          ]} />
          <Input label="Couleur" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
          {errors && <p className="text-sm text-error">{errors}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Annuler</Button>
            <Button onClick={create}>Créer</Button>
          </div>
        </div>
      </Modal>
      <ConfirmDialog open={!!confirmId} title="Supprimer la matière" message="Cette action supprimera aussi les données liées." onConfirm={() => confirmId && remove(confirmId)} onCancel={() => setConfirmId(null)} />
    </div>
  )
}
