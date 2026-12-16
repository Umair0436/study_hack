import type { ReactNode } from "react"
import { Check } from "lucide-react"
import { Logo } from "@/components/ui"

export function AuthCard({ title, subtitle, children, footer }: {
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-2">
      <BrandPanel />
      <div className="flex min-h-screen items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="lg:hidden mb-10"><Logo /></div>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 mb-8 text-stone-500">{subtitle}</p>
          {children}
          <p className="mt-8 text-sm text-stone-500">{footer}</p>
        </div>
      </div>
    </div>
  )
}

function BrandPanel() {
  return (
    <div className="relative hidden overflow-hidden bg-brand-600 lg:flex lg:flex-col lg:justify-between lg:p-12">

      <div className="relative"><Logo light /></div>

      <div className="relative">
        <div className="relative mx-auto h-56 max-w-sm">
          <div className="absolute inset-x-6 top-0 h-44 rotate-[-6deg] rounded-3xl bg-white/10" />
          <div className="absolute inset-x-3 top-3 h-44 rotate-[3deg] rounded-3xl bg-white/20" />
          <div className="absolute inset-x-0 top-6 flex h-44 flex-col justify-between rounded-3xl bg-white p-6 shadow-2xl shadow-black/40">
            <span className="w-fit rounded-full text-xs font-semibold uppercase tracking-wider text-stone-400">Question</span>
            <p className="text-lg font-semibold text-stone-900">Where does photosynthesis happen in a plant cell?</p>
            <span className="text-xs text-stone-400">Tap to reveal the answer</span>
          </div>
        </div>

        <h2 className="mt-12 text-3xl font-bold leading-tight tracking-tight text-white">
          Turn your notes into<br /><span className="text-marker">flashcards</span> in seconds.
        </h2>
        <ul className="mt-6 space-y-3 text-stone-300">
          {["Upload any lecture PDF", "AI writes the questions for you", "Study smarter before exams"].map((item) => (
            <li key={item} className="flex items-center gap-3">
              <span className="grid size-5 place-items-center rounded-full bg-marker"><Check className="size-3 text-stone-900" strokeWidth={3} /></span>
              {item}
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-sm text-stone-500">Made for students, by a student.</p>
    </div>
  )
}
