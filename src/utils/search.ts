/** Minuscules sans accents, pour une recherche tolérante. */
export function normalizeText(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Vrai si la requête (vide = tout) apparaît dans l'un des champs. */
export function matchesQuery(query: string, ...fields: (string | null | undefined)[]): boolean {
  const q = normalizeText(query.trim())
  if (q === '') return true
  return fields.some((f) => f && normalizeText(f).includes(q))
}
