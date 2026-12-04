import { useState, type ReactNode } from 'react'

const KEY = 'studytrack.folds'

function read(): Record<string, boolean> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, boolean>) : {}
  } catch {
    return {}
  }
}

/** Section repliable dont l'état (ouvert / fermé) est retenu sur l'appareil. Fermée par défaut : l'écran reste court. */
export function Fold({ id, title, summary, children }: { id: string; title: string; summary?: string; children: ReactNode }) {
  const [open, setOpen] = useState(() => read()[id] === true)
  return (
    <details
      open={open}
      onToggle={(e) => {
        const now = (e.currentTarget as HTMLDetailsElement).open
        setOpen(now)
        try {
          localStorage.setItem(KEY, JSON.stringify({ ...read(), [id]: now }))
        } catch {
          /* stockage indisponible */
        }
      }}
      className="rounded-2xl border border-border bg-surface"
    >
      <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 px-4 py-3 text-lg font-bold focus:outline-none focus:ring-2 focus:ring-accent">
        <span>{title}</span>
        {summary && <span className="text-sm font-normal text-text-secondary">{summary}</span>}
      </summary>
      <div className="space-y-6 px-4 pb-4">{children}</div>
    </details>
  )
}
