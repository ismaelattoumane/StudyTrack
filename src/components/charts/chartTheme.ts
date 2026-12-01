/** Couleurs des graphiques, alignées sur la palette du cahier (4.1). Jamais de violet. */
export const CHART = {
  axis: '#A3B3CF',
  grid: '#2A3F6B',
  tooltipBg: '#142040',
  tooltipBorder: '#2A3F6B',
  text: '#F1F5F9',
  accent: '#38D0FF',
  warning: '#FFC83D',
  success: '#3BE0A4',
}

export const tooltipStyles = {
  contentStyle: { background: CHART.tooltipBg, border: `1px solid ${CHART.tooltipBorder}`, borderRadius: 12, color: CHART.text },
  labelStyle: { color: CHART.text },
  itemStyle: { color: CHART.text },
}

/** Motifs de trait : permettent de distinguer les courbes sans se fier à la couleur seule. */
export const DASHES = ['', '6 3', '2 3', '10 3 2 3', '4 4']
