import type { KeyboardEvent } from 'react'

interface TabsProps<T extends string> {
  tabs: { id: T; label: string }[]
  active: T
  onChange: (id: T) => void
  ariaLabel: string
}

/** Onglets accessibles : flèches gauche/droite pour naviguer. Le panneau associé porte id="panel-<id>". */
export function Tabs<T extends string>({ tabs, active, onChange, ariaLabel }: TabsProps<T>) {
  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const next = (index + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
    onChange(tabs[next].id)
    document.getElementById(`tab-${tabs[next].id}`)?.focus()
  }
  return (
    <div role="tablist" aria-label={ariaLabel} className="flex flex-wrap gap-1 border-b border-border">
      {tabs.map((t, i) => (
        <button
          key={t.id}
          id={`tab-${t.id}`}
          type="button"
          role="tab"
          aria-selected={active === t.id}
          aria-controls={`panel-${t.id}`}
          tabIndex={active === t.id ? 0 : -1}
          onClick={() => onChange(t.id)}
          onKeyDown={(e) => onKeyDown(e, i)}
          className={`px-4 py-2 text-sm font-medium -mb-px border-b-2 focus:outline-none focus:ring-2 focus:ring-accent ${
            active === t.id ? 'border-accent text-accent' : 'border-transparent text-text-secondary hover:text-text'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
