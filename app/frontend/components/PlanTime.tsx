import { useState } from "react"
import { router, useForm } from "@inertiajs/react"
import { AlertTriangle, Pencil } from "lucide-react"
import { countdownLabel, formatExamDate, ReadinessBar, urgencyClass } from "@/components/Exam"
import { TimeFields } from "@/components/PlanForm"
import { Button } from "@/components/ui"
import { duration, type Plan } from "@/lib/plan"

/** How far along the plan is, the exam countdown, and a warning when there isn't enough time. */
export function PlanTime({ plan, dailyMinutes, today }: { plan: Plan; dailyMinutes: number[]; today: string }) {
  const [editing, setEditing] = useState(false)
  const done = plan.steps.filter((step) => step.done).length
  const percent = Math.round((done / plan.steps.length) * 100)
  const passed = plan.days_left != null && plan.days_left < 0

  if (editing) return <EditTime plan={plan} dailyMinutes={dailyMinutes} today={today} onClose={() => setEditing(false)} />

  return (
    <>
      <section className="mt-6 rounded-2xl bg-white p-5 ring-1 ring-stone-200/70" aria-label="Your progress">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-stone-500">
          {plan.exam_on && plan.days_left != null && (
            <>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${passed ? "bg-stone-100 text-stone-600" : urgencyClass(plan.days_left)}`}>
                {countdownLabel(plan.days_left)}
              </span>
              <span>{formatExamDate(plan.exam_on)}</span>
            </>
          )}
          {plan.schedule ? <span>Up to {duration(plan.minutes_per_day)} a day</span> : !plan.exam_on && <span>Got an exam date? Set it to get a plan for each day.</span>}
          <Button variant="secondary" onClick={() => setEditing(true)} className="ml-auto">
            <Pencil className="size-3.5" /> {plan.schedule ? "Change" : "Set exam date"}
          </Button>
        </div>
        <div className="mt-4 flex items-baseline justify-between text-sm">
          <span className="font-semibold">{done} of {plan.steps.length} steps done</span>
          <span className="text-stone-500">{percent}%</span>
        </div>
        <ReadinessBar percent={percent} label="Steps done" className="mt-1.5" />
      </section>
      {plan.schedule && plan.schedule.left_out.length > 0 && <ShortOnTime plan={plan} />}
    </>
  )
}

function ShortOnTime({ plan }: { plan: Plan }) {
  const [saving, setSaving] = useState(false)
  const { left_out, enough_minutes_per_day: enough } = plan.schedule!
  const count = left_out.length
  const important = plan.steps.filter((step) => step.importance === "must" && left_out.includes(step.id)).length

  const study = (minutes: number) => router.patch("/plan", { minutes_per_day: minutes }, {
    preserveScroll: true, onStart: () => setSaving(true), onFinish: () => setSaving(false),
  })

  return (
    <div role="status" className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl bg-amber-100 p-5 text-sm text-amber-700">
      <AlertTriangle className="size-5 shrink-0" />
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-semibold">There isn't time for everything</p>
        <p>
          {count === 1 ? "1 step doesn't" : `${count} steps don't`} fit before your exam.{" "}
          {important === 0 ? "The most important ones are all in." : `${important} of them ${important === 1 ? "is" : "are"} marked "Most important".`}
          {enough == null && " Even 4 hours a day wouldn't fit them all."}
        </p>
      </div>
      {enough != null && <Button onClick={() => study(enough)} disabled={saving}>Fit it all: {duration(enough)} a day</Button>}
    </div>
  )
}

function EditTime({ plan, dailyMinutes, today, onClose }: { plan: Plan; dailyMinutes: number[]; today: string; onClose: () => void }) {
  const passed = plan.days_left != null && plan.days_left < 0
  const form = useForm({ exam_on: passed ? "" : plan.exam_on ?? "", minutes_per_day: plan.minutes_per_day })

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    form.patch("/plan", { preserveScroll: true, onSuccess: onClose })
  }

  return (
    <form onSubmit={save} className="mt-6 rounded-2xl bg-white p-5 ring-1 ring-stone-200/70">
      <div className="grid gap-4 sm:grid-cols-2">
        <TimeFields values={form.data} errors={form.errors} dailyMinutes={dailyMinutes} today={today}
          onExam={(date) => form.setData("exam_on", date)} onMinutes={(minutes) => form.setData("minutes_per_day", minutes)} />
      </div>
      <p className="mt-3 text-sm text-stone-500">Your steps and what you've ticked off stay the same. Only the days change.</p>
      <div className="mt-4 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={form.processing}>{form.processing ? "Saving…" : "Save"}</Button>
      </div>
    </form>
  )
}
