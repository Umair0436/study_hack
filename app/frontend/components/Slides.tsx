import { useEffect, useRef, type ReactNode } from "react"
import { FileText, type LucideIcon } from "lucide-react"

/** One screen at a time: how far along it is, the screen itself, and the buttons to move on. */
export function Slides({ label, at, last, sources, alert, buttons, children }: {
  label: string
  /** The position of the screen that's showing. */
  at: number
  /** How many screens there are, without the one at the end. */
  last: number
  /** The files it was made from. */
  sources: string[]
  alert?: ReactNode
  buttons: ReactNode
  children: ReactNode
}) {
  // Each new screen starts at the top, and screen readers start reading it.
  const card = useRef<HTMLDivElement>(null)
  const shown = useRef(at)
  useEffect(() => {
    if (shown.current === at) return
    shown.current = at
    window.scrollTo({ top: 0 })
    card.current?.focus({ preventScroll: true })
  }, [at])

  return (
    <div>
      <div className="flex items-center gap-3">
        <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={last} aria-valuenow={at} className="h-2 flex-1 overflow-hidden rounded-full bg-stone-200">
          <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(at / last) * 100}%` }} />
        </div>
        <span className="text-xs font-semibold text-stone-500 tabular-nums">{Math.min(at + 1, last)} / {last}</span>
      </div>

      <div key={at} ref={card} tabIndex={-1} className="mt-4 min-h-80 animate-fade-up rounded-3xl bg-white p-6 ring-1 ring-stone-200/70 outline-none motion-reduce:animate-none sm:p-8">
        {children}
      </div>

      {alert}

      {/* Stays in reach of your thumb on a phone when the screen is long. */}
      <div className="sticky bottom-0 z-10 mt-2 flex items-center justify-between gap-3 bg-paper py-3">{buttons}</div>

      <p className="mt-4 flex items-start gap-2 text-xs text-stone-500">
        <FileText className="mt-0.5 size-3.5 shrink-0" />
        <span className="min-w-0 break-words">Made by AI from {sources.join(", ")}. It can make mistakes, so check your notes when something looks off.</span>
      </p>
    </div>
  )
}

/** What kind of screen this is, at the top of it. */
export function Kind({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return <p className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-marker px-3 py-1 text-xs font-semibold text-stone-900"><Icon className="size-3.5" /> {children}</p>
}
