import { SubjectTag } from '../../components/SubjectTag'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, Card, EmptyState, Fold, LoadingState, ProgressBar } from '../../components/ui'
import { GroupedBarChart } from '../../components/charts/GroupedBarChart'
import { TrendChart } from '../../components/charts/TrendChart'
import { CHART } from '../../components/charts/chartTheme'
import { useAppData } from '../../hooks/useAppData'
import {
  averageEvolution,
  chapterProgress,
  generalAverage,
  generalAverageEvolution,
  normalizeScore,
  notionMastery,
  objectiveStatus,
  prioritySubjects,
  progressPercent,
  ranking,
  subjectAverages,
} from '../../services/calculations'
import { TodayCard } from './TodayCard'
import { AlertsCard } from './AlertsCard'
import { BadgesCard } from './BadgesCard'
import { PriorityCard } from './PriorityCard'
import { classSummary, formatDiff } from '../../services/classComparison'
import { mergeSeries } from '../../utils/chartData'
import { formatDate, formatNote, formatNumber, formatPercent } from '../../utils/format'
import { OBJECTIVE_TYPE_LABELS, OBJECTIVE_UNITS } from '../../utils/labels'
import { getHiddenSections, resolveSettings } from '../../utils/settings'

const STAT_COLORS = ['#38d0ff', '#3be0a4', '#ffc83d', '#ff8a65', '#4dd0e1', '#a3e635']

function Stat({ label, value, detail, i = 0 }: { label: string; value: string; detail?: string; i?: number }) {
  return (
    <Card accent={STAT_COLORS[i % STAT_COLORS.length]}>
      <p className="text-sm text-text-secondary">{label}</p>
      <p className="mt-1 text-4xl font-bold">{value}</p>
      {detail && <p className="mt-1 text-xs text-text-secondary">{detail}</p>}
    </Card>
  )
}

export function DashboardPage() {
  const { data, error } = useAppData()
  const navigate = useNavigate()

  if (!data) return <LoadingState error={error} />

  if (data.subjects.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">🏠 Accueil</h1>
        <Card>
          <EmptyState title="Aucune donnée pour le moment" description="Commencez par ajouter vos matières, puis vos notes et vos chapitres." actionLabel="Ajouter une matière" onAction={() => navigate('/subjects')} />
        </Card>
      </div>
    )
  }

  const settings = resolveSettings(data.settings)
  const mode = settings.calculationPreferences.generalAverageMode
  const weights = settings.calculationPreferences.subjectWeights
  const hidden = getHiddenSections(settings)
  const show = (id: string) => !hidden.includes(id)

  const active = data.subjects.filter((s) => !s.isArchived)
  const activeIds = new Set(active.map((s) => s.id))
  const evaluations = data.evaluations.filter((e) => activeIds.has(e.subjectId))
  const chapters = data.chapters.filter((c) => activeIds.has(c.subjectId))
  const chapterIds = new Set(chapters.map((c) => c.id))
  const notions = data.notions.filter((n) => chapterIds.has(n.chapterId))

  const items = subjectAverages(data.subjects, data.evaluations)
  const vsClass = classSummary(evaluations)
  const general = generalAverage(items.map((i) => ({ subjectId: i.subjectId, average: i.average })), mode, weights)
  const ranked = ranking(items)
  const progress = chapterProgress(chapters)
  const mastery = notionMastery(notions)

  const generalRows = mergeSeries([{ key: 'general', points: generalAverageEvolution(active.map((s) => s.id), evaluations, mode, weights) }])
  const subjectSeries = active
    .map((s) => ({ subject: s, points: averageEvolution(evaluations.filter((e) => e.subjectId === s.id)) }))
    .filter((x) => x.points.length > 0)
  const subjectRows = mergeSeries(subjectSeries.map((x) => ({ key: x.subject.id, points: x.points })))

  const targetRows = items.filter((i) => i.average !== null || i.targetAverage !== null).map((i) => ({ name: i.name, average: i.average, target: i.targetAverage }))
  const priorities = prioritySubjects(items).slice(0, 5)
  const hasTargets = items.some((i) => i.targetAverage !== null)

  const recent = [...evaluations].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
  const recentChapters = [...chapters].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5)
  const toReview = chapters.filter((c) => c.status === 'to_review')

  const objectiveCtx = { subjects: active, evaluations, chapters, mode, weights }
  const upcoming = data.objectives
    .filter((o) => o.status === 'active')
    .sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999'))
    .slice(0, 5)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold">🏠 Accueil</h1>
        <Link to="/settings" className="text-sm text-text-secondary underline hover:text-text">Personnaliser</Link>
      </div>

      <PriorityCard average={general === null ? '—' : `${formatNote(general)}/20`} />
      <TodayCard />
      <AlertsCard />

      <Fold id="badges" title="🏆 Niveau et badges">
        <BadgesCard />
      </Fold>

      <Fold id="numbers" title="📊 Mes chiffres" summary={general === null ? undefined : `${formatNote(general)}/20`}>
      <section aria-label="Indicateurs généraux" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat i={0} label="Moyenne générale" value={general === null ? '—' : `${formatNote(general)} / 20`} detail={mode === 'weighted' ? 'Moyenne pondérée par matière' : 'Chaque matière a le même poids'} />
        <Stat i={1} label="Matières" value={String(active.length)} detail={data.subjects.length > active.length ? `${data.subjects.length - active.length} archivée(s)` : undefined} />
        <Stat i={2} label="Évaluations" value={String(evaluations.length)} />
        <Stat i={3} label="Chapitres terminés" value={`${progress.finished} / ${progress.total}`} detail={`${progress.mastered} maîtrisé(s)`} />
        <Stat i={4} label="Notions maîtrisées" value={`${mastery.byLevel.mastered} / ${mastery.total}`} />
        {vsClass && <Stat i={5} label="Où je me situe" value={`${formatDiff(vsClass.diff)} pt`} detail={vsClass.level === 'above' ? 'Au-dessus de la moyenne de classe' : vsClass.level === 'below' ? 'Sous la moyenne de classe' : 'Dans la moyenne de classe'} />}
        <Card>
          <p className="text-sm text-text-secondary mb-2">Progression générale</p>
          <ProgressBar value={progressPercent(chapters)} label="Chapitres terminés ou maîtrisés" />
        </Card>
      </section>

      </Fold>

      <Fold id="charts" title="📈 Graphiques">
      {show('ranking') && (
        <Card>
          <h2 className="font-medium mb-3">Classement des matières</h2>
          {ranked.length === 0 ? (
            <EmptyState title="Pas encore de notes" description="Le classement apparaîtra dès la première évaluation notée." />
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              <GroupedBarChart
                data={ranked.map((r) => ({ name: r.name, average: r.average }))}
                categoryKey="name"
                bars={[{ key: 'average', name: 'Moyenne', color: CHART.accent }]}
                domain={[0, 20]}
                ariaLabel={`Classement des matières : ${ranked.map((r) => `${r.rank}. ${r.name} ${formatNote(r.average)}`).join(', ')}`}
              />
              <ol className="space-y-2 text-sm">
                {ranked.map((r) => (
                  <li key={r.subjectId} className="flex items-center justify-between border-b border-border pb-2">
                    <span>
                      <span className="inline-block w-6 text-text-secondary">{r.rank}.</span>
                      <Link to={`/subjects/${r.subjectId}`} className="hover:underline">{r.name}</Link>
                      {ranked.filter((x) => x.rank === r.rank).length > 1 && <span className="ml-2 text-xs text-text-secondary">(ex æquo)</span>}
                    </span>
                    <span className="font-medium">{formatNote(r.average)}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </Card>
      )}

      {show('evolution') && (
        <Card>
          <h2 className="font-medium mb-3">Évolution de la moyenne générale</h2>
          {generalRows.length === 0 ? (
            <EmptyState title="Pas encore de notes" />
          ) : (
            <TrendChart data={generalRows} series={[{ key: 'general', name: 'Moyenne générale', color: CHART.accent }]} ariaLabel="Évolution de la moyenne générale" />
          )}
        </Card>
      )}

      {show('bySubject') && (
        <Card>
          <h2 className="font-medium mb-3">Évolution par matière</h2>
          {subjectRows.length === 0 ? (
            <EmptyState title="Pas encore de notes" />
          ) : (
            <TrendChart
              data={subjectRows}
              series={subjectSeries.map((x) => ({ key: x.subject.id, name: x.subject.name, color: x.subject.color }))}
              ariaLabel="Évolution de la moyenne de chaque matière"
              height={300}
            />
          )}
        </Card>
      )}

      {show('targets') && (
        <Card>
          <h2 className="font-medium mb-3">Moyennes et objectifs</h2>
          {targetRows.length === 0 ? (
            <EmptyState title="Rien à comparer" description="Ajoutez des notes et définissez un objectif par matière." />
          ) : (
            <GroupedBarChart
              data={targetRows}
              categoryKey="name"
              bars={[
                { key: 'average', name: 'Moyenne', color: CHART.accent },
                { key: 'target', name: 'Objectif', color: CHART.warning },
              ]}
              domain={[0, 20]}
              ariaLabel={`Moyennes et objectifs : ${targetRows.map((r) => `${r.name}, moyenne ${formatNote(r.average)}, objectif ${formatNote(r.target)}`).join(' ; ')}`}
            />
          )}
        </Card>
      )}

      </Fold>

      <Fold id="details" title="📋 Détails">
      <div className="grid gap-4 lg:grid-cols-2">
        {show('priorities') && (
          <Card>
            <h2 className="font-medium mb-3">Matières prioritaires</h2>
            {priorities.length === 0 ? (
              <p className="text-sm text-text-secondary">{hasTargets ? 'Aucune matière sous son objectif.' : 'Définissez un objectif de moyenne par matière pour repérer les priorités.'}</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {priorities.map((p) => (
                  <li key={p.subjectId} className="flex items-center justify-between border-b border-border pb-2">
                    <Link to={`/subjects/${p.subjectId}`} className="hover:underline">{p.name}</Link>
                    <span>
                      {formatNote(p.average)} / objectif {formatNote(p.targetAverage)} <Badge variant="warning">−{formatNote(p.gap)}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {show('recent') && (
          <Card>
            <h2 className="font-medium mb-3">Dernières évaluations</h2>
            {recent.length === 0 ? (
              <p className="text-sm text-text-secondary">Aucune évaluation.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {recent.map((e) => {
                  const n = e.score === null ? null : normalizeScore(e.score, e.maxScore)
                  return (
                    <li key={e.id} className="flex items-center justify-between gap-2 border-b border-border pb-2">
                      <span>
                        {e.title} <span className="text-text-secondary"><SubjectTag id={e.subjectId} /> · {formatDate(e.date)}</span>
                      </span>
                      <span className="whitespace-nowrap font-medium">{e.score === null ? 'Non notée' : `${formatNumber(e.score)}/${formatNumber(e.maxScore)} (${formatNote(n)}/20)`}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        )}

        {show('chapters') && (
          <>
            <Card>
              <h2 className="font-medium mb-3">Chapitres à revoir</h2>
              {toReview.length === 0 ? (
                <p className="text-sm text-text-secondary">Aucun chapitre à revoir.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {toReview.map((c) => (
                    <li key={c.id}>
                      <Link to={`/subjects/${c.subjectId}`} className="hover:underline">{c.title}</Link> <span className="text-text-secondary"><SubjectTag id={c.subjectId} /></span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <h2 className="font-medium mb-3">Derniers chapitres modifiés</h2>
              {recentChapters.length === 0 ? (
                <p className="text-sm text-text-secondary">Aucun chapitre.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {recentChapters.map((c) => (
                    <li key={c.id}>
                      <Link to={`/subjects/${c.subjectId}`} className="hover:underline">{c.title}</Link>{' '}
                      <span className="text-text-secondary"><SubjectTag id={c.subjectId} /> · modifié le {formatDate(c.updatedAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        )}

        {show('objectives') && (
          <Card>
            <h2 className="font-medium mb-3">Prochains objectifs</h2>
            {upcoming.length === 0 ? (
              <p className="text-sm text-text-secondary">
                Aucun objectif actif. <Link to="/objectives" className="text-accent underline">Définir un objectif</Link>
              </p>
            ) : (
              <ul className="space-y-2 text-sm">
                {upcoming.map((o) => {
                  const st = objectiveStatus(o, objectiveCtx)
                  const isPercent = OBJECTIVE_UNITS[o.type] === '%'
                  return (
                    <li key={o.id} className="flex items-center justify-between gap-2 border-b border-border pb-2">
                      <span>
                        {OBJECTIVE_TYPE_LABELS[o.type]}
                        {o.subjectId ? <> <SubjectTag id={o.subjectId} /></> : null}
                        {o.deadline ? <span className="text-text-secondary"> · avant le {formatDate(o.deadline)}</span> : null}
                      </span>
                      <span className="whitespace-nowrap">
                        {isPercent ? formatPercent(st.current) : formatNote(st.current)} → {isPercent ? formatPercent(st.target) : formatNote(st.target)}{' '}
                        <Badge variant={st.reached ? 'success' : 'default'}>{st.reached ? 'Atteint' : 'En cours'}</Badge>
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        )}
      </div>
      </Fold>
    </div>
  )
}
