import { useEffect, useState, type ReactNode } from "react"
import { Check } from "lucide-react"
import { Logo } from "@/components/ui"

// Sample cards the log-in page flips through to show what the app does.
const SAMPLES = [
  { q: "Where does photosynthesis happen in a plant cell?", a: "In the chloroplasts." },
  { q: "What does the mitochondria produce?", a: "ATP, the cell's energy." },
  { q: "What is Newton's second law?", a: "Force equals mass times acceleration (F = ma)." },
]

export function AuthCard({ title, subtitle, children, footer }: {
  title: string
  subtitle: ReactNode
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-2">
      <BrandPanel />
      <div className="flex min-h-screen items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="mb-8 lg:hidden">
            <Logo />
            <div className="mt-8"><AutoFlipCard compact /></div>
          </div>
          <div className="mb-6 hidden lg:block"><Logo /></div>

          <h1 className="text-4xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 mb-8 text-stone-500">{subtitle}</p>
          {children}
          <p className="mt-6 text-sm text-stone-500">{footer}</p>
        </div>
      </div>
    </div>
  )
}

/** The dark showcase on the left. Fixed colours so it looks the same in light and dark mode. */
function BrandPanel() {
  return (
    <div className="dot-grid relative hidden overflow-hidden bg-[#1c1b18] text-[#f3f0eb] lg:flex lg:flex-col lg:justify-between lg:p-12">
      <div className="relative"><Logo light /></div>

      <div className="relative mx-auto w-full max-w-md">
        <FileChips />
        <AutoFlipCard />
      </div>

      <div className="relative">
        <h2 className="text-3xl font-bold leading-tight tracking-tight">
          Turn your notes into<br /><span className="text-[#bcd8c3]">flashcards</span> in seconds.
        </h2>
        <ul className="mt-5 space-y-2.5 text-[#bab4ad]">
          {["Upload notes, slides or PDFs", "AI writes the questions for you", "Test yourself and see your score"].map((item) => (
            <li key={item} className="flex items-center gap-3">
              <span className="grid size-5 place-items-center rounded-full bg-[#bcd8c3]"><Check className="size-3 text-[#1c1b18]" strokeWidth={3} /></span>
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** PDF, Word and PowerPoint chips "dropping" into the card stack. */
function FileChips() {
  const chips = [
    { label: "PDF", colour: "bg-[#f3d4cf] text-[#8a2c1f]", delay: "0s" },
    { label: "DOCX", colour: "bg-[#d3e1f3] text-[#1f4a8a]", delay: "0.6s" },
    { label: "PPTX", colour: "bg-[#f5dcc4] text-[#8a4a12]", delay: "1.2s" },
  ]
  return (
    <div className="mb-6 flex justify-center gap-2">
      {chips.map((c) => (
        <span key={c.label} style={{ animationDelay: c.delay }}
          className={`animate-drop rounded-lg px-2.5 py-1 text-[11px] font-bold tracking-wide shadow-[0_8px_20px_-6px_rgb(0_0_0/0.5)] ${c.colour}`}>
          {c.label}
        </span>
      ))}
    </div>
  )
}

/** A flashcard that flips by itself and cycles through sample questions. */
function AutoFlipCard({ compact = false }: { compact?: boolean }) {
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = setInterval(() => setStep((s) => s + 1), 2800)
    return () => clearInterval(timer)
  }, [])

  const index = Math.floor(step / 2) % SAMPLES.length
  const flipped = step % 2 === 1
  const sample = SAMPLES[index]

  return (
    <div className="relative">
      {!compact && (
        <span className="absolute -top-3 -right-3 z-10 rounded-full bg-[#bcd8c3] px-3 py-1 text-xs font-bold text-[#1c1b18] shadow-[0_8px_20px_-6px_rgb(0_0_0/0.5)]">
          93% · first try
        </span>
      )}

      {/* Neat stack: two cards peeking out underneath, same angle as the top one */}
      <div className="relative">
        <div className="absolute inset-x-6 -bottom-4 h-full rounded-2xl bg-[rgb(255_255_255/0.12)]" />
        <div className="absolute inset-x-3 -bottom-2 h-full rounded-2xl bg-[rgb(255_255_255/0.22)]" />

        <div className={`flip-card relative ${compact ? "h-32" : "h-44"} ${flipped ? "is-flipped" : ""}`}>
          <div className="flip-card-inner">
            <div className="flip-card-face flex flex-col justify-between rounded-2xl bg-[#ffffff] p-5 text-[#1c1b18] shadow-[0_25px_50px_-12px_rgb(0_0_0/0.6)] ring-1 ring-[rgb(0_0_0/0.05)]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9d978f]">Question</span>
              <p className={`${compact ? "text-base" : "text-lg"} font-semibold leading-snug`}>{sample.q}</p>
              <span className="text-xs text-[#9d978f]">Card {index + 1} of 15</span>
            </div>
            <div className="flip-card-face flip-card-back flex flex-col justify-between rounded-2xl bg-[#bcd8c3] p-5 text-[#1c1b18] shadow-[0_25px_50px_-12px_rgb(0_0_0/0.6)]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4a5e50]">Answer</span>
              <p className={`${compact ? "text-base" : "text-lg"} leading-snug`}>{sample.a}</p>
              <span className="text-xs text-[#4a5e50]">Knew it? ✓</span>
            </div>
          </div>
        </div>
      </div>

      {!compact && (
        <div className="mt-8 flex justify-center gap-1.5">
          {SAMPLES.map((_, i) => (
            <span key={i} className={`h-1.5 rounded-full transition-all ${i === index ? "w-6 bg-[#bcd8c3]" : "w-1.5 bg-[rgb(255_255_255/0.25)]"}`} />
          ))}
        </div>
      )}
    </div>
  )
}
