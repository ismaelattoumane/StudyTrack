import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'

const items = [
  { to: '/', icon: '🏠', label: 'Accueil', end: true },
  { to: '/subjects', icon: '📚', label: 'Matières', end: false },
  { to: '/planning', icon: '🗓️', label: 'Planning', end: false },
  { to: '/assistant', icon: '🤖', label: 'Assistant', end: false },
]

const more = [
  { to: '/revisions', icon: '✏️', label: 'Révisions' },
  { to: '/mock-exam', icon: '⏱️', label: 'Blanc' },
  { to: '/cards', icon: '🃏', label: 'Fiches' },
  { to: '/mistakes', icon: '📓', label: 'Erreurs' },
  { to: '/bac', icon: '🎓', label: 'Bac' },
  { to: '/statistics', icon: '📈', label: 'Stats' },
  { to: '/badges', icon: '🏆', label: 'Badges' },
  { to: '/objectives', icon: '🎯', label: 'Objectifs' },
  { to: '/bulletin', icon: '📄', label: 'Bulletin' },
  { to: '/search', icon: '🔎', label: 'Recherche' },
  { to: '/settings', icon: '⚙️', label: 'Réglages' },
]

const tabClass = (active: boolean) =>
  `flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] leading-tight focus:outline-none focus:ring-2 focus:ring-inset focus:ring-accent ${
    active ? 'font-bold text-accent bg-interactive' : 'text-text-secondary'
  }`

/** Barre de navigation fixe en bas de l'écran, uniquement sur téléphone. L'onglet « Plus » ouvre les autres pages. */
export function BottomNav() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const moreActive = more.some((m) => pathname.startsWith(m.to))
  return (
    <>
      {open && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/60" onClick={() => setOpen(false)} aria-hidden="true" />
      )}
      {open && (
        <div
          role="dialog"
          aria-label="Autres pages"
          className="md:hidden fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4rem)] z-50 rounded-t-3xl border border-border bg-surface p-4 shadow-2xl"
        >
          <ul className="grid grid-cols-4 gap-3">
            {more.map((m) => (
              <li key={m.to}>
                <NavLink
                  to={m.to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-accent ${
                      isActive ? 'gradient-fun text-bg' : 'bg-interactive text-text'
                    }`
                  }
                >
                  <span className="text-3xl leading-none" aria-hidden="true">{m.icon}</span>
                  {m.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      )}
      <nav
        aria-label="Navigation rapide"
        className="md:hidden fixed inset-x-0 bottom-0 z-50 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
      >
        {items.map((it) => (
          <NavLink key={it.to} to={it.to} end={it.end} onClick={() => setOpen(false)} className={({ isActive }) => tabClass(isActive && !open)}>
            <span className="text-2xl leading-none" aria-hidden="true">{it.icon}</span>
            <span className="max-w-full truncate">{it.label}</span>
          </NavLink>
        ))}
        <button type="button" className={tabClass(open || moreActive)} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <span className="text-2xl leading-none" aria-hidden="true">➕</span>
          <span>Plus</span>
        </button>
      </nav>
    </>
  )
}
