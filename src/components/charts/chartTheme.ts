/** Couleurs des graphiques, alignées sur la palette du cahier (4.1). Jamais de violet. */
export const CHART = {
  axis: '#94A3B8',
  grid: '#293544',
  tooltipBg: '#171F29',
  tooltipBorder: '#293544',
  text: '#F1F5F9',
  accent: '#38BDF8',
  warning: '#FBBF24',
  success: '#34D399',
}

export const tooltipStyles = {
  contentStyle: { background: CHART.tooltipBg, border: `1px solid ${CHART.tooltipBorder}`, borderRadius: 6, color: CHART.text },
  labelStyle: { color: CHART.text },
  itemStyle: { color: CHART.text },
}

/** Motifs de trait : permettent de distinguer les courbes sans se fier à la couleur seule. */
export const DASHES = ['', '6 3', '2 3', '10 3 2 3', '4 4']
