/** Mini-analyseur Markdown (gras, italique, code, titres, listes, blocs de code). Aucun HTML n'est jamais interprété. */

export type Inline = { t: 'text'; v: string } | { t: 'bold'; c: Inline[] } | { t: 'italic'; c: Inline[] } | { t: 'code'; v: string }

export type Block =
  | { t: 'p'; c: Inline[] }
  | { t: 'h'; level: 1 | 2 | 3; c: Inline[] }
  | { t: 'ul'; items: Inline[][] }
  | { t: 'ol'; items: Inline[][] }
  | { t: 'code'; v: string }

const INLINE = /`([^`\n]+)`|\*\*([^\n]+?)\*\*|(?<![*\w])\*(?![\s*])([^*\n]+?)(?<![\s*])\*(?![*\w])/

export function parseInline(text: string): Inline[] {
  const out: Inline[] = []
  let rest = text
  while (rest.length > 0) {
    const m = INLINE.exec(rest)
    if (!m) {
      out.push({ t: 'text', v: rest })
      break
    }
    if (m.index > 0) out.push({ t: 'text', v: rest.slice(0, m.index) })
    if (m[1] !== undefined) out.push({ t: 'code', v: m[1] })
    else if (m[2] !== undefined) out.push({ t: 'bold', c: parseInline(m[2]) })
    else out.push({ t: 'italic', c: parseInline(m[3] ?? '') })
    rest = rest.slice(m.index + m[0].length)
  }
  return out
}

const UL = /^\s*[-*•]\s+(.*)$/
const OL = /^\s*\d+[.)]\s+(.*)$/
const HEADING = /^(#{1,6})\s+(.*)$/
const FENCE = /^\s*```/

export function parseMarkdown(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, '\n').split('\n')
  const blocks: Block[] = []
  let para: string[] = []
  const flush = () => {
    if (para.length > 0) blocks.push({ t: 'p', c: parseInline(para.join('\n')) })
    para = []
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? ''
    if (FENCE.test(line)) {
      flush()
      const code: string[] = []
      i++
      while (i < lines.length && !FENCE.test(lines[i] ?? '')) code.push(lines[i++] ?? '')
      blocks.push({ t: 'code', v: code.join('\n') })
      continue
    }
    if (line.trim() === '') {
      flush()
      continue
    }
    const h = HEADING.exec(line)
    if (h) {
      flush()
      blocks.push({ t: 'h', level: Math.min(h[1]!.length, 3) as 1 | 2 | 3, c: parseInline((h[2] ?? '').replace(/\s*#+\s*$/, '')) })
      continue
    }
    const ul = UL.exec(line)
    const ol = ul ? null : OL.exec(line)
    if (ul || ol) {
      flush()
      const kind = ul ? 'ul' : 'ol'
      const re = ul ? UL : OL
      const items: Inline[][] = []
      let j = i
      while (j < lines.length) {
        const m = re.exec(lines[j] ?? '')
        if (!m) break
        items.push(parseInline(m[1] ?? ''))
        j++
      }
      i = j - 1
      blocks.push({ t: kind, items })
      continue
    }
    para.push(line)
  }
  flush()
  return blocks
}
