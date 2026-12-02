import { useState, type CSSProperties } from 'react'
import { useAppData } from '../../hooks/useAppData'
import { buildWeek, type WeekBlock } from '../../services/weekLayout'
import { readableTextColor, tint } from '../../utils/colors'
import { currentMoment } from './planningActions'

const HOUR_PX = 56
const DAY_SHORT = ['', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

function hh(min: number): string {
  return `${Math.floor(min / 60)}h`
}

function blockStyle(b: WeekBlock, startMin: number): CSSProperties {
  const top = ((b.startMin - startMin) / 60) * HOUR_PX
  const height = Math.max(((b.endMin - b.startMin) / 60) * HOUR_PX - 2, 18)
  const base: CSSProperties = { top, height }
  if (b.kind === 'class') {
    return b.color
      ? { ...base, backgroundColor: tint(b.color, 0.22), borderLeft: `5px solid ${b.color}` }
      : { ...base, backgroundColor: 'rgba(163, 179, 207, 0.14)', borderLeft: '5px solid #a3b3cf' }
  }
  const color = b.color ?? '#38d0ff'
  if (b.status === 'proposed') return { ...base, backgroundColor: tint(color, 0.18), border: `2px dashed ${color}` }
  return { ...base, backgroundColor: color, color: readableTextColor(color), opacity: b.status === 'done' ? 0.65 : 1 }
}

interface Props {
  weekStart: string
  /** « classes » : uniquement l'emploi du temps type (cours), sans séances ni évaluations. */
  mode?: 'full' | 'classes'
  onPlanItemClick?: (itemId: string) => void
}

/** Grille de la semaine : colonnes = jours, lignes = heures, blocs colorés par matière. */
export function WeekGrid({ weekStart, mode = 'full', onPlanItemClick }: Props) {
  const { data } = useAppData()
  const [now] = useState(() => currentMoment())
  const [picked, setPicked] = useState<number | null>(null)
  if (!data) return null

  const planner = mode === 'classes' ? { ...data.planner, planItems: [], exams: [] } : data.planner
  const week = buildWeek({ weekStart, today: now.date, planner, subjects: data.subjects, chapters: data.chapters })
  const days = week.days.filter((d) => d.weekday <= 5 || d.hasContent)
  const todayIndex = days.findIndex((d) => d.isToday)
  const mobile = picked !== null && picked < days.length ? picked : todayIndex >= 0 ? todayIndex : 0
  const height = ((week.endMin - week.startMin) / 60) * HOUR_PX
  const hours = Array.from({ length: (week.endMin - week.startMin) / 60 }, (_, i) => week.startMin + i * 60)
  const showNow = todayIndex >= 0 && now.minutes >= week.startMin && now.minutes <= week.endMin
  const cols = { '--cols': `3rem repeat(${days.length}, minmax(0, 1fr))` } as CSSProperties

  return (
    <div>
      <div className="mb-3 flex gap-2 md:hidden" role="group" aria-label="Choisir le jour">
        {days.map((d, i) => (
          <button
            key={d.date}
            type="button"
            onClick={() => setPicked(i)}
            aria-pressed={mobile === i}
            className={`min-h-11 flex-1 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-accent ${mobile === i ? 'gradient-fun text-bg' : 'bg-interactive text-text-secondary'}`}
          >
            {DAY_SHORT[d.weekday]}
            <span className="block text-xs font-normal">{Number(d.date.slice(8))}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-[3rem_1fr] gap-x-1 md:[grid-template-columns:var(--cols)]" style={cols}>
        <div />
        {days.map((d, i) => (
          <div key={d.date} className={`${i === mobile ? '' : 'hidden'} md:block pb-2 text-center`}>
            <div className={`mx-auto rounded-xl px-1 py-1 text-sm font-bold ${d.isToday ? 'gradient-fun text-bg' : 'text-text-secondary'}`}>
              {DAY_SHORT[d.weekday]} {Number(d.date.slice(8))}
            </div>
            {d.exams.map((e) => (
              <div
                key={e.key}
                className="mt-1 truncate rounded-lg px-1.5 py-1 text-xs font-bold"
                style={e.color ? { backgroundColor: e.color, color: readableTextColor(e.color) } : { backgroundColor: '#ffc83d', color: '#0b0f14' }}
                title={e.title}
              >
                📌 {e.title}
              </div>
            ))}
          </div>
        ))}

        <div className="relative" style={{ height }} aria-hidden="true">
          {hours.map((h) => (
            <span key={h} className="absolute right-1 -translate-y-2 text-xs text-text-secondary" style={{ top: ((h - week.startMin) / 60) * HOUR_PX }}>
              {hh(h)}
            </span>
          ))}
        </div>

        {days.map((d, i) => (
          <div
            key={d.date}
            className={`${i === mobile ? '' : 'hidden'} md:block relative rounded-xl border border-border ${d.isToday ? 'bg-interactive/40' : 'bg-card'}`}
            style={{
              height,
              backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${HOUR_PX - 1}px, rgba(163,179,207,0.15) ${HOUR_PX - 1}px, rgba(163,179,207,0.15) ${HOUR_PX}px)`,
            }}
          >
            {d.blocks.map((b) => {
              const content = (
                <>
                  <span className="block truncate font-bold">{b.status === 'done' ? '✅ ' : b.recap ? '🔁 ' : ''}{b.label}</span>
                  {b.endMin - b.startMin >= 45 && <span className="block text-xs opacity-80">{b.start}–{b.end}</span>}
                </>
              )
              const cls = 'absolute inset-x-1 overflow-hidden rounded-lg px-2 py-1 text-left text-sm leading-tight'
              const itemId = b.itemId
              return b.kind === 'plan' && onPlanItemClick && itemId ? (
                <button key={b.key} type="button" className={`${cls} pop focus:outline-none focus:ring-2 focus:ring-text`} style={blockStyle(b, week.startMin)} onClick={() => onPlanItemClick(itemId)} aria-label={`Modifier la séance : ${b.label}, ${b.start} à ${b.end}`}>
                  {content}
                </button>
              ) : (
                <div key={b.key} className={cls} style={blockStyle(b, week.startMin)} title={`${b.label} ${b.start}–${b.end}`}>
                  {content}
                </div>
              )
            })}
            {d.isToday && showNow && (
              <div className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-error" style={{ top: ((now.minutes - week.startMin) / 60) * HOUR_PX }} aria-hidden="true">
                <span className="absolute -left-1 -top-1 h-2.5 w-2.5 rounded-full bg-error" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
