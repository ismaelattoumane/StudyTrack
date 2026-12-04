import { readableTextColor } from '../../utils/colors'
import { useEffect, useState, type FormEvent } from 'react'
import { MENU_EVENT } from '../../hooks/useTouchGestures'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAppData } from '../../hooks/useAppData'

const items = [
  { to: '/', label: '🏠 Accueil' },
  { to: '/subjects', label: '📚 Matières' },
  { to: '/assistant', label: '🤖 Assistant' },
  { to: '/badges', label: '🏆 Badges' },
  { to: '/planning', label: '🗓️ Planning' },
  { to: '/bulletin', label: '📄 Bulletin' },
  { to: '/bac', label: '🎓 Bac' },
  { to: '/revisions', label: '✏️ Révisions' },
  { to: '/mock-exam', label: '⏱️ Examen blanc' },
  { to: '/cards', label: '🃏 Fiches du jour' },
  { to: '/mistakes', label: '📓 Erreurs' },
  { to: '/statistics', label: '📈 Stats' },
  { to: '/objectives', label: '🎯 Objectifs' },
  { to: '/settings', label: '⚙️ Réglages' },
]

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `block px-3 py-2.5 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-accent ${
    isActive ? 'gradient-fun text-bg font-bold shadow-md' : 'text-text-secondary hover:bg-interactive hover:text-text'
  }`

export function Sidebar() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const { data } = useAppData()
  useEffect(() => {
    const onMenu = (e: Event) => setOpen((e as CustomEvent<{ open: boolean }>).detail.open)
    window.addEventListener(MENU_EVENT, onMenu)
    return () => window.removeEventListener(MENU_EVENT, onMenu)
  }, [])
  // le hook de gestes doit connaître l'état réel (bouton ☰, clic sur le fond...)
  useEffect(() => {
    window.dispatchEvent(new CustomEvent(MENU_EVENT, { detail: { open } }))
  }, [open])
  const subjects = data?.subjects.filter((s) => !s.isArchived) ?? []

  function onSearch(e: FormEvent) {
    e.preventDefault()
    navigate(`/search?q=${encodeURIComponent(query.trim())}`)
    setOpen(false)
  }

  return (
    <>
      <button
        type="button"
        className="md:hidden fixed top-[calc(env(safe-area-inset-top)+0.75rem)] left-3 z-50 bg-interactive text-text px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-accent"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}
        aria-expanded={open}
        aria-controls="sidebar"
      >
        ☰
      </button>
      {open && <div className="md:hidden fixed inset-0 z-30 bg-black/60" onClick={() => setOpen(false)} aria-hidden="true" />}
      <aside
        id="sidebar"
        className={`fixed inset-y-0 left-0 z-40 w-64 overflow-y-auto bg-surface border-r border-border p-4 pt-[calc(env(safe-area-inset-top)+1rem)] transition-[transform,visibility] md:translate-x-0 ${
          open ? 'translate-x-0' : 'invisible -translate-x-full md:visible'
        }`}
      >
        <p className="text-xl font-semibold text-text mb-4 pl-10 md:pl-0">StudyTrack</p>
        <form role="search" onSubmit={onSearch} className="mb-4">
          <label htmlFor="global-search" className="sr-only">
            Rechercher une matière, un chapitre ou une notion
          </label>
          <input
            id="global-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher…"
            className="block w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-text placeholder-text-secondary focus:border-accent focus:ring-1 focus:ring-accent focus:outline-none"
          />
        </form>
        <nav aria-label="Navigation principale" className="flex flex-col gap-1">
          {items.map((it) => (
            <NavLink key={it.to} to={it.to} end={it.to === '/'} className={linkClass} onClick={() => setOpen(false)}>
              {it.label}
            </NavLink>
          ))}
        </nav>
        {subjects.length > 0 && (
          <nav aria-label="Matières" className="mt-6">
            <p className="px-3 mb-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">Matières</p>
            <div className="flex flex-col gap-1">
              {subjects.map((s) => (
                <NavLink
                  key={s.id}
                  to={`/subjects/${s.id}`}
                  className="pop block rounded-xl px-3 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-accent"
                  style={{ backgroundColor: s.color, color: readableTextColor(s.color) }}
                  onClick={() => setOpen(false)}
                >
                  {s.name}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </aside>
    </>
  )
}
