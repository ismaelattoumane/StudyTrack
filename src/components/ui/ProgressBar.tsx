interface ProgressBarProps {
  /** 0 à 100 ; null = pas de donnée. */
  value: number | null
  label: string
}

/** Barre de progression avec la valeur écrite en toutes lettres (pas uniquement visuelle). */
export function ProgressBar({ value, label }: ProgressBarProps) {
  const pct = value === null ? 0 : Math.max(0, Math.min(100, value))
  return (
    <div>
      <div className="flex justify-between text-sm text-text-secondary mb-1.5">
        <span>{label}</span>
        <span>{value === null ? '—' : `${Math.round(pct)} %`}</span>
      </div>
      <div
        className="h-3 rounded-full bg-interactive overflow-hidden"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value === null ? undefined : Math.round(pct)}
      >
        <div className="h-3 rounded-full gradient-fun transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
