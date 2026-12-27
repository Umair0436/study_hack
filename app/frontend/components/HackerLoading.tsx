import { useEffect, useState } from "react"

/** Milliseconds between typed letters. All the lines take about 4 seconds. */
const TYPING_SPEED = 22
/** After this long the AI is probably busy and being asked again, so say it's still going. */
const SLOW_AFTER = 15_000
const LONGEST_TITLE = 24

/** Shown while the AI makes a set's cards: a hacker "breaking into" the student's own notes. */
export function HackerLoading({ title, words }: { title: string; words: number }) {
  return <HackerScreen text="Turning them into flashcards. This usually takes a few seconds." lines={[
    `breaking into "${title.length > LONGEST_TITLE ? `${title.slice(0, LONGEST_TITLE).trim()}…` : title}"`,
    `unlocking ${words.toLocaleString()} words`,
    "skipping the boring parts",
    "stealing the important bits",
    "guessing what's on your exam",
    "building your flashcards",
  ]} />
}

/** The same screen for other things the AI makes. `lines` are typed out one after another. */
export function HackerScreen({ text, lines }: { text: string; lines: string[] }) {
  const letters = lines.join("").length

  // How many letters are typed so far, across all the lines.
  const [typed, setTyped] = useState(0)
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTyped(letters)
      return
    }
    const timer = setInterval(() => setTyped((n) => Math.min(n + 1, letters)), TYPING_SPEED)
    return () => clearInterval(timer)
  }, [letters])

  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="rounded-3xl bg-white p-6 text-center ring-1 ring-stone-200/70 sm:p-10">
      <div role="status">
        <p className="text-lg font-semibold">Hacking your notes…</p>
        <p className="mt-1 text-sm text-stone-500">
          {slow ? "Tough security on this one. Still working on it…" : text}
        </p>
      </div>

      {/* Fixed colours, so it looks like a terminal in light and dark mode. */}
      <div aria-hidden="true" className="mx-auto mt-6 max-w-md overflow-hidden rounded-2xl bg-[#121110] text-left ring-1 ring-[#f3f0eb]/10">
        <div className="flex items-center gap-1.5 border-b border-[#f3f0eb]/10 px-4 py-3">
          <span className="size-2.5 rounded-full bg-[#e0786c]" />
          <span className="size-2.5 rounded-full bg-[#e3b866]" />
          <span className="size-2.5 rounded-full bg-[#8fc79d]" />
          <span className="ml-2 font-mono text-xs text-[#8b877c]">studyhack</span>
        </div>
        <ul className="space-y-1.5 px-4 py-4 font-mono text-xs text-[#bcd8c3] sm:text-sm">
          {lines.map((line, i) => {
            const before = lines.slice(0, i).join("").length
            const shown = line.slice(0, Math.max(typed - before, 0))
            const last = i === lines.length - 1
            // The last line stays open, because the cards aren't done until this screen goes away.
            const current = typed >= before && (last || typed < before + line.length)
            return (
              <li key={line} className="flex gap-2 whitespace-pre">
                <span className="text-[#8b877c]">{shown === "" && !current ? " " : current ? ">" : "✓"}</span>
                <span className="min-w-0 truncate">{shown}</span>
                {current && <span className="-ml-1.5 w-2 animate-pulse bg-[#bcd8c3] motion-reduce:animate-none" />}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
