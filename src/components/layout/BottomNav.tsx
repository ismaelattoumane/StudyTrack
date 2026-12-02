import { NavLink } from 'react-router-dom'

const items = [
  { to: '/', label: '🏠 Accueil', end: true },
  { to: '/subjects', label: '📚 Matières', end: false },
  { to: '/planning', label: '🗓️ Planning', end: false },
  { to: '/assistant', label: '🤖 Assistant', end: false },
  { to: '/revisions', label: '✏️ Révisions', end: false },
]

/** Barre de navigation fixe en bas de l'écran, uniquement sur téléphone. */
export function BottomNav() {
  return (
    <nav
      aria-label="Navigation rapide"
      className="md:hidden fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      {items.map((it) => (
        <NavLink
          key={it.to}
          to={it.to}
          end={it.end}
          className={({ isActive }) =>
            `flex min-h-14 flex-1 items-center justify-center px-1 text-sm focus:outline-none focus:ring-2 focus:ring-inset focus:ring-accent ${
              isActive ? 'font-bold text-accent bg-interactive' : 'text-text-secondary'
            }`
          }
        >
          {it.label}
        </NavLink>
      ))}
    </nav>
  )
}
