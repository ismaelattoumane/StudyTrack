import { useState } from 'react'
import { Alert, Card, Input } from '../ui'
import { projectedAverage, requiredScore } from '../../services/calculations'
import type { Evaluation } from '../../types'
import { formatNote, formatNumber } from '../../utils/format'
import { parseNumber } from '../../utils/forms'

interface Props {
  /** Évaluations de la matière sur laquelle porte le calcul. */
  evaluations: Evaluation[]
  /** Objectif proposé par défaut (objectif de la matière). */
  defaultTarget?: number | null
}

/** Répond à « quelle note pour atteindre X de moyenne ? » et « quelle moyenne si j'obtiens Y ? » (cahier 7.6). */
export function RequiredScoreCalculator({ evaluations, defaultTarget = null }: Props) {
  const [target, setTarget] = useState(defaultTarget === null ? '' : String(defaultTarget))
  const [coefficient, setCoefficient] = useState('1')
  const [maxScore, setMaxScore] = useState('20')
  const [hypothetical, setHypothetical] = useState('')

  const coef = parseNumber(coefficient) ?? NaN
  const max = parseNumber(maxScore) ?? NaN
  const targetValue = parseNumber(target)
  const hypo = parseNumber(hypothetical)

  const required = targetValue === null ? null : requiredScore(evaluations, targetValue, coef, max)
  const projected = hypo === null ? null : projectedAverage(evaluations, hypo, coef, max)

  return (
    <Card>
      <h3 className="font-medium">Simulateur de prochaine évaluation</h3>
      <p className="mt-1 text-sm text-text-secondary">Le calcul tient compte des coefficients et des notes déjà enregistrées.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Input label="Prochain coefficient" inputMode="decimal" value={coefficient} onChange={(e) => setCoefficient(e.target.value)} />
        <Input label="Prochain barème" inputMode="decimal" value={maxScore} onChange={(e) => setMaxScore(e.target.value)} />
        <Input label="Moyenne visée (sur 20)" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="ex. 15" />
      </div>

      <div className="mt-4 space-y-3" aria-live="polite">
        {required === null ? (
          <p className="text-sm text-text-secondary">Indiquez une moyenne visée pour connaître la note nécessaire.</p>
        ) : required.status === 'possible' ? (
          <Alert tone="info">
            Pour atteindre {formatNote(targetValue)} de moyenne, il faut obtenir au moins <strong>{formatNumber(required.score)} / {formatNumber(max)}</strong> au prochain devoir.
          </Alert>
        ) : required.status === 'reached' ? (
          <Alert tone="success">Objectif déjà atteint : même avec 0 au prochain devoir, la moyenne reste au-dessus de {formatNote(targetValue)}.</Alert>
        ) : required.status === 'impossible' ? (
          <Alert tone="warning">Impossible : même avec la note maximale au prochain devoir, la moyenne ne peut pas atteindre {formatNote(targetValue)}.</Alert>
        ) : required.status === 'no_data' ? (
          <Alert tone="warning">Pas assez de données : aucune note n’est encore enregistrée dans cette matière.</Alert>
        ) : (
          <Alert tone="warning">Paramètres invalides : la moyenne visée doit être comprise entre 0 et 20, le coefficient et le barème supérieurs à 0.</Alert>
        )}

        <div className="grid gap-3 sm:grid-cols-3 items-end">
          <Input label="Si j’obtiens (note)" inputMode="decimal" value={hypothetical} onChange={(e) => setHypothetical(e.target.value)} placeholder="ex. 16" />
          <p className="text-sm sm:col-span-2 pb-2">
            {hypo === null
              ? 'Saisissez une note pour simuler la nouvelle moyenne.'
              : projected === null
                ? 'Simulation impossible avec ces valeurs.'
                : (
                    <>
                      Nouvelle moyenne : <strong>{formatNote(projected)} / 20</strong>
                    </>
                  )}
          </p>
        </div>
      </div>
    </Card>
  )
}
