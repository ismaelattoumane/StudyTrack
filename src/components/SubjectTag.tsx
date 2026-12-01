import { useAppData } from '../hooks/useAppData'
import { SubjectChip } from './ui'

/** Pastille pleine de la matière, retrouvée par son identifiant. */
export function SubjectTag({ id }: { id: string }) {
  const { data } = useAppData()
  const s = data?.subjects.find((x) => x.id === id)
  if (!s) return <span className="text-text-secondary">—</span>
  return <SubjectChip name={s.name} color={s.color} className="!py-0.5 !text-xs" />
}
