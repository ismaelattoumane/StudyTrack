import type { ReactNode } from 'react'
import { parseMarkdown, type Block, type Inline } from '../utils/markdown'

function inline(nodes: Inline[]): ReactNode[] {
  return nodes.map((n, i) => {
    switch (n.t) {
      case 'text':
        return n.v
      case 'bold':
        return <strong key={i}>{inline(n.c)}</strong>
      case 'italic':
        return <em key={i}>{inline(n.c)}</em>
      case 'code':
        return <code key={i} className="rounded bg-bg px-1.5 py-0.5 text-[0.9em]">{n.v}</code>
    }
  })
}

function block(b: Block, i: number): ReactNode {
  switch (b.t) {
    case 'p':
      return <p key={i} className="whitespace-pre-line">{inline(b.c)}</p>
    case 'h':
      return <p key={i} className={b.level === 1 ? 'text-xl font-bold' : 'text-lg font-bold'}>{inline(b.c)}</p>
    case 'ul':
      return <ul key={i} className="list-disc space-y-1 pl-6">{b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ul>
    case 'ol':
      return <ol key={i} className="list-decimal space-y-1 pl-6">{b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ol>
    case 'code':
      return <pre key={i} className="overflow-x-auto rounded-lg bg-bg p-3 text-sm"><code>{b.v}</code></pre>
  }
}

/** Affiche du Markdown simple sans jamais injecter de HTML. */
export function Markdown({ text }: { text: string }) {
  return <div className="space-y-2">{parseMarkdown(text).map(block)}</div>
}
