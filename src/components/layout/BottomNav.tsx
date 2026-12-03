import { NavLink } from 'react-router-dom'

const items = [
  { to: '/', icon: '🏠', label: 'Accueil', end: true },
  { to: '/subjects', icon: '📚', label: 'Matières', end: false },
  { to: '/planning', icon: '🗓️', label: 'Planning', end: false },
  { to: '/assistant', icon: '🤖', label: 'Assistant', end: false },
  { to: '/revisions', icon: '✏️', label: 'Révisions', end: false },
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
            `flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] leading-tight focus:outline-none focus:ring-2 focus:ring-inset focus:ring-accent ${
              isActive ? 'font-bold text-accent bg-interactive' : 'text-text-secondary'
            }`
          }
        >
          <span className="text-2xl leading-none" aria-hidden="true">{it.icon}</span>
          <span className="max-w-full truncate">{it.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
