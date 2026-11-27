import { NavLink } from 'react-router-dom'
import { useState } from 'react'

const items = [
  { to: '/', label: 'Dashboard' },
  { to: '/subjects', label: 'Matières' },
  { to: '/revisions', label: 'Révisions' },
  { to: '/statistics', label: 'Statistiques' },
  { to: '/objectives', label: 'Objectifs' },
  { to: '/settings', label: 'Paramètres' },
]

export function Sidebar() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        className="md:hidden fixed top-3 left-3 z-40 bg-interactive text-text px-3 py-2 rounded-md"
        onClick={() => setOpen((v) => !v)}
        aria-label="Menu"
      >
        ☰
      </button>
      <aside
        className={`fixed md:static z-30 top-0 left-0 h-full w-60 bg-surface border-r border-border p-4 transform transition-transform ${open ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        <h1 className="text-xl font-semibold text-text mb-6">StudyTrack</h1>
        <nav className="flex flex-col gap-1">
          {items.map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              end={it.to === '/'}
              className={({ isActive }) =>
                `px-3 py-2 rounded-md text-sm ${isActive ? 'bg-interactive text-accent' : 'text-text-secondary hover:bg-interactive hover:text-text'}`
              }
              onClick={() => setOpen(false)}
            >
              {it.label}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  )
}
