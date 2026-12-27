import { useState, type ReactNode } from "react"
import { Link, router } from "@inertiajs/react"
import { ArrowRight, Check, PartyPopper, RotateCcw, Target } from "lucide-react"
import { formatExamDate } from "@/components/Exam"
import { duration, type Plan, type PlanMaterial, type PlanStep } from "@/lib/plan"

/** The steps: a list for each day when there's an exam ahead, otherwise one checklist. */
export function PlanSteps({ plan, today }: { plan: Plan; today: string }) {
  const { schedule, steps } = plan
  const byId = new Map(steps.map((step) => [step.id, step]))
  const numbers = new Map(steps.map((step, i) => [step.id, i + 1]))
  const materials = new Map(plan.materials.map((material) => [material.id, material]))
  const pick = (ids: number[]) => ids.flatMap((id) => byId.get(id) ?? [])
  const severalFiles = plan.materials.filter((material) => !material.error).length > 1
  const allDone = steps.every((step) => step.done)
  // Files added straight to the plan have no cards, so only mention cards when there are some.
  const hasCards = plan.cards != null || plan.materials.some((material) => material.deck_id != null)

  const list = (items: PlanStep[]) => (
    <ol className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200/70">
      {items.map((step) => (
        <StepRow key={step.id} step={step} number={numbers.get(step.id)!} material={step.material_id == null ? undefined : materials.get(step.material_id)}
          showFile={severalFiles} />
      ))}
    </ol>
  )

  if (!schedule) {
    return (
      <div className="mt-8 space-y-8">
        {allDone && <AllDone hasCards={hasCards} />}
        <Section title="Study in this order">{list(steps)}</Section>
      </div>
    )
  }

  // Steps done before today. The ones done today are still on today's list.
  const planned = new Set(schedule.days.flatMap((day) => day.step_ids))
  const doneBefore = steps.filter((step) => step.done && !planned.has(step.id))

  return (
    <div className="mt-8 space-y-8">
      {allDone && <AllDone hasCards={hasCards} />}
      {schedule.days.map((day) => {
        const items = pick(day.step_ids)
        const isToday = day.date === today
        if (items.length === 0) return null
        return (
          <Section key={day.date} title={isToday ? "Today" : formatExamDate(day.date)} note={duration(day.minutes)} highlight={isToday}>
            {list(items)}
            {isToday && !allDone && items.every((step) => step.done) && (
              <p className="mt-3 text-sm font-semibold text-stone-700">Done for today. See you tomorrow!</p>
            )}
          </Section>
        )
      })}
      {schedule.review_from && !allDone && (
        <Section title={`From ${formatExamDate(schedule.review_from)}`}>
          <p className="flex items-center gap-3 rounded-2xl bg-marker-soft p-5 text-sm text-stone-700">
            <RotateCcw className="size-4 shrink-0" />
            <span>Nothing new to learn. Go over everything again{hasCards && " and practise your cards"} until the exam.</span>
          </p>
        </Section>
      )}
      {schedule.left_out.length > 0 && <Section title="If you have time left">{list(pick(schedule.left_out))}</Section>}
      {doneBefore.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-stone-500 hover:text-stone-900">
            {doneBefore.length} step{doneBefore.length === 1 ? "" : "s"} done before today
          </summary>
          <div className="mt-3">{list(doneBefore)}</div>
        </details>
      )}
    </div>
  )
}

function Section({ title, note, highlight = false, children }: { title: string; note?: string; highlight?: boolean; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline gap-3">
        <h2 className="text-lg font-bold tracking-tight">{highlight ? <span className="bg-marker px-1">{title}</span> : title}</h2>
        {note && <span className="text-sm text-stone-500">{note}</span>}
      </div>
      {children}
    </section>
  )
}

function AllDone({ hasCards }: { hasCards: boolean }) {
  return (
    <p className="flex items-center gap-3 rounded-2xl bg-marker-soft p-5 font-semibold text-stone-900">
      <PartyPopper className="size-5 shrink-0" /> You've finished every step. Keep going over your {hasCards ? "cards" : "lessons"} until the exam.
    </p>
  )
}

function StepRow({ step, number, material, showFile }: { step: PlanStep; number: number; material?: PlanMaterial; showFile: boolean }) {
  const [saving, setSaving] = useState(false)

  const toggle = () => router.patch(`/plan/steps/${step.id}`, { done: !step.done }, {
    preserveScroll: true, onStart: () => setSaving(true), onFinish: () => setSaving(false),
  })

  return (
    <li className="flex gap-4 p-5">
      <button
        type="button"
        role="checkbox"
        aria-checked={step.done}
        aria-label={`Step ${number}: ${step.title}`}
        disabled={saving}
        onClick={toggle}
        className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 transition disabled:opacity-50 ${
          step.done ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 hover:border-stone-900"
        }`}
      >
        {step.done && <Check className="size-3.5" strokeWidth={3} />}
      </button>
      <div className="min-w-0 flex-1">
        <Link href={`/plan/steps/${step.id}`} className={`font-semibold break-words underline-offset-4 hover:underline ${step.done ? "text-stone-400 line-through" : "text-stone-900"}`}>
          {number}. {step.title}
        </Link>
        {!step.done && step.details && <p className="mt-1 text-sm leading-relaxed break-words text-stone-500">{step.details}</p>}
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
          <span>{duration(step.minutes)}</span>
          {step.importance === "must" && <span className="rounded-full bg-orange-100 px-2 py-0.5 font-semibold text-orange-700">Most important</span>}
          {step.importance === "extra" && <span className="rounded-full bg-stone-100 px-2 py-0.5 font-semibold text-stone-600">Extra</span>}
          {step.quiz && (
            <span className={`rounded-full px-2 py-0.5 font-semibold ${step.quiz.right === step.quiz.total ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
              Quiz {step.quiz.right}/{step.quiz.total}
            </span>
          )}
          {showFile && material && <span className="max-w-full truncate">{material.title}</span>}
          {material?.deck_id != null && (
            <Link href={`/sets/${material.deck_id}`} className="font-semibold text-stone-900 underline-offset-4 hover:underline">Practise the cards</Link>
          )}
        </p>
        {(!step.done || step.lesson === "ready") && (
          <div className="mt-3 flex flex-wrap gap-2">
            <LessonButton step={step} />
            {/* The quiz is for after the lesson. */}
            {step.done && (
              <Link href={`/plan/steps/${step.id}/quiz`} className="inline-flex items-center gap-1.5 rounded-xl bg-marker px-3.5 py-2 text-sm font-semibold text-stone-900 transition hover:bg-marker-soft">
                <Target className="size-4" /> {step.quiz ? "See your answers" : "Take the quiz"}
              </Link>
            )}
          </div>
        )}
      </div>
    </li>
  )
}

/** Opens the step's lesson. The first time, that also has the AI write it. */
function LessonButton({ step }: { step: PlanStep }) {
  const className = "inline-flex items-center gap-1.5 rounded-xl bg-stone-100 px-3.5 py-2 text-sm font-semibold text-stone-900 transition hover:bg-marker disabled:opacity-50"
  const [starting, setStarting] = useState(false)

  if (step.lesson) {
    return <Link href={`/plan/steps/${step.id}`} className={className}>Open lesson <ArrowRight className="size-4" /></Link>
  }
  return (
    <button type="button" disabled={starting} className={className}
      onClick={() => router.post(`/plan/steps/${step.id}/lesson`, {}, { onStart: () => setStarting(true), onFinish: () => setStarting(false) })}>
      Start lesson <ArrowRight className="size-4" />
    </button>
  )
}
