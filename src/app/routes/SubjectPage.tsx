import { useParams } from 'react-router-dom'
export function SubjectPage() {
  const { id } = useParams()
  return <div><h1 className="text-2xl font-semibold">Matière {id}</h1><p className="text-text-secondary mt-2">Page en construction</p></div>
}
