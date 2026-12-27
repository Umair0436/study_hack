import type { ReactNode } from "react"
import { ArrowDown } from "lucide-react"
import { deckColour } from "@/components/ui"
import type { Picture } from "@/lib/plan"

type Item = Picture["items"][number]

/** A simple picture of an idea. The AI writes the words and the app draws it, so it always fits the screen. */
export function LessonPicture({ picture }: { picture: Picture }) {
  const Drawing = { steps: Steps, cycle: Cycle, timeline: Timeline, layers: Layers, compare: Compare, parts: Parts }[picture.kind]

  return (
    <figure className="mt-6">
      {picture.title && picture.kind !== "parts" && <figcaption className="mb-3 text-sm font-semibold text-stone-500">{picture.title}</figcaption>}
      <Drawing items={picture.items} title={picture.title} />
    </figure>
  )
}

/** Boxes with arrows between them: next to each other when there's room, otherwise below each other. */
function Steps({ items }: { items: Item[] }) {
  const inRow = items.length <= 3
  return (
    <ol className={`flex flex-col items-stretch gap-1.5 ${inRow ? "sm:flex-row" : ""}`}>
      {items.map((item, i) => (
        <li key={i} className={`flex flex-1 flex-col items-center gap-1.5 ${inRow ? "sm:flex-row" : ""}`}>
          <Tile item={item} number={i + 1} className="w-full self-stretch bg-marker-soft" />
          {i < items.length - 1 && <ArrowDown aria-hidden="true" className={`size-4 shrink-0 text-stone-400 ${inRow ? "sm:-rotate-90 rtl:sm:rotate-90" : ""}`} />}
        </li>
      ))}
    </ol>
  )
}

/** A ring with the steps around it, and what each one is next to it. */
function Cycle({ items }: { items: Item[] }) {
  const RADIUS = 38
  const spot = (i: number) => {
    const angle = (i / items.length) * 2 * Math.PI - Math.PI / 2
    return { x: 50 + RADIUS * Math.cos(angle), y: 50 + RADIUS * Math.sin(angle) }
  }

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div aria-hidden="true" className="relative size-44 shrink-0">
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full text-stone-300">
          <circle cx="50" cy="50" r={RADIUS} fill="none" stroke="currentColor" strokeWidth="1.5" />
          {/* An arrow halfway between each step and the next. */}
          {items.map((_, i) => {
            const { x, y } = spot(i + 0.5)
            const turn = ((i + 0.5) / items.length) * 360
            return <path key={i} d="M-3 -3.5 L3 0 L-3 3.5" transform={`translate(${x} ${y}) rotate(${turn})`} fill="none" stroke="currentColor" strokeWidth="2" className="text-stone-500" />
          })}
        </svg>
        {items.map((item, i) => (
          <span key={i} style={{ left: `${spot(i).x}%`, top: `${spot(i).y}%` }}
            className="absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-marker text-lg font-bold text-stone-900">
            {item.emoji ?? i + 1}
          </span>
        ))}
      </div>
      <ol className="w-full min-w-0 flex-1 space-y-3">
        {items.map((item, i) => (
          <li key={i} className="flex gap-3">
            <Bubble small>{item.emoji ?? i + 1}</Bubble>
            <Words item={item} />
          </li>
        ))}
      </ol>
    </div>
  )
}

/** Moments on a line. What's between two of them is written next to the line. */
function Timeline({ items }: { items: Item[] }) {
  return (
    <ol>
      {items.map((item, i) => {
        const last = i === items.length - 1
        return (
          <li key={i} className="flex gap-4">
            <div className="flex flex-col items-center">
              <Bubble>{item.emoji ?? i + 1}</Bubble>
              {!last && <span className={`min-h-4 flex-1 ${item.next ? `w-2 ${deckColour(i).solid}` : "w-0.5 bg-stone-300"}`} />}
            </div>
            <div className={`min-w-0 flex-1 pt-1.5 ${last ? "" : "pb-4"}`}>
              <Words item={item} />
              {!last && item.next && (
                <p className={`mt-3 inline-block rounded-lg px-3 py-1.5 text-sm font-semibold break-words ${deckColour(i).bg} ${deckColour(i).text}`}>{item.next}</p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** Things built on top of each other. The first one is at the bottom, and the widest. */
function Layers({ items }: { items: Item[] }) {
  return (
    <ol className="flex flex-col-reverse items-center gap-1.5">
      {items.map((item, i) => (
        <li key={i} style={{ width: `${100 - i * 7}%` }}>
          <Tile item={item} number={i + 1} className={deckColour(i).bg} />
        </li>
      ))}
    </ol>
  )
}

function Compare({ items }: { items: Item[] }) {
  return (
    <ul className={`grid gap-2.5 ${columns(items)}`}>
      {items.map((item, i) => <li key={i}><Tile item={item} className={`h-full ${deckColour(i).bg}`} /></li>)}
    </ul>
  )
}

/** One thing at the top, and what it's made of below it. */
function Parts({ items, title }: { items: Item[]; title: string }) {
  return (
    <div className="flex flex-col items-center">
      {title && <>
        <p className="rounded-xl bg-stone-900 px-4 py-2 text-center text-sm font-semibold break-words text-white">{title}</p>
        <span aria-hidden="true" className="h-4 w-0.5 bg-stone-300" />
      </>}
      <ul className={`grid w-full gap-2.5 rounded-2xl border-2 border-stone-300 p-2.5 ${columns(items)}`}>
        {items.map((item, i) => <li key={i}><Tile item={item} className={`h-full ${deckColour(i).bg}`} /></li>)}
      </ul>
    </div>
  )
}

/** Two fit next to each other on a phone. Three don't. */
function columns(items: Item[]) {
  return items.length === 3 ? "sm:grid-cols-3" : "grid-cols-2"
}

function Tile({ item, number, className }: { item: Item; number?: number; className: string }) {
  return (
    <div className={`rounded-xl p-3.5 ${className}`}>
      {(item.emoji ?? number) != null && <p aria-hidden="true" className="mb-1 text-xl leading-none font-bold text-stone-900">{item.emoji ?? number}</p>}
      <Words item={item} />
    </div>
  )
}

function Bubble({ children, small = false }: { children: ReactNode; small?: boolean }) {
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full bg-marker font-bold text-stone-900 ${small ? "size-7 text-sm" : "size-10 text-lg"}`}>{children}</span>
  )
}

function Words({ item }: { item: Item }) {
  return (
    <div className="min-w-0 text-sm">
      <p className="font-bold break-words text-stone-900">{item.label}</p>
      {item.points.map((point, i) => <p key={i} className="mt-0.5 leading-snug break-words text-stone-700">{point}</p>)}
    </div>
  )
}
