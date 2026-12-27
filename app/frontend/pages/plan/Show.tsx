import { useEffect } from "react"
import { Head, Link, router } from "@inertiajs/react"
import { AlertCircle, ArrowRight, Layers, RotateCcw } from "lucide-react"
import { AppLayout } from "@/components/AppLayout"
import { HackerScreen } from "@/components/HackerLoading"
import { PlanForm, type UsableSet } from "@/components/PlanForm"
import { PlanSteps } from "@/components/PlanSteps"
import { PlanTime } from "@/components/PlanTime"
import { Button } from "@/components/ui"
import { duration, type Plan } from "@/lib/plan"

export default function PlanShow({ plan, sets, plans_left, max_files, daily_minutes, today }: {
  plan: Plan | null
  sets: UsableSet[]
  plans_left: number
  max_files: number
  daily_minutes: number[]
  today: string
}) {
  // While the AI works in the background, check back every 2 seconds.
  const making = plan?.status === "processing"
  useEffect(() => {
    if (!making) return
    const timer = setInterval(() => router.reload({ only: ["plan", "plans_left"] }), 2000)
    return () => clearInterval(timer)
  }, [making])

  return (
    <AppLayout>
      <Head title="Study plan" />
      {!plan ? (
        <>
          <h1 className="text-3xl font-bold tracking-tight">Study plan</h1>
          <p className="mt-1 text-stone-500">Give us all the material for one course. You get one plan: what to study, in which order, step by step.</p>
          <PlanForm sets={sets} plansLeft={plans_left} maxFiles={max_files} dailyMinutes={daily_minutes} today={today} />
        </>
      ) : plan.status === "processing" ? (
        <HackerScreen
          text="Putting your whole course in order. Long files can take a minute or two."
          lines={[
            `breaking into ${plan.materials.length} file${plan.materials.length === 1 ? "" : "s"}`,
            "reading every page",
            "putting the basics first",
            "finding what the exam will ask",
            "timing each step",
            "building your plan",
          ]}
        />
      ) : plan.status === "failed" ? (
        <FailedPlan plan={plan} />
      ) : (
        <ReadyPlan plan={plan} plansLeft={plans_left} dailyMinutes={daily_minutes} today={today} />
      )}
    </AppLayout>
  )
}

function startOver() {
  router.delete("/plan")
}

/** Files that couldn't be read, so the student knows the plan doesn't cover them. */
function UnreadFiles({ plan }: { plan: Plan }) {
  const unread = plan.materials.filter((material) => material.error)
  if (unread.length === 0) return null

  return (
    <div role="alert" className="mt-4 space-y-1 rounded-xl bg-red-50 px-4 py-3 text-sm break-words text-red-700">
      <p className="font-semibold">{unread.length === 1 ? "1 file isn't in this plan" : `${unread.length} files aren't in this plan`}</p>
      {unread.map((material) => <p key={material.id}>{material.title}: {material.error}</p>)}
    </div>
  )
}

function FailedPlan({ plan }: { plan: Plan }) {
  // Trying again only helps when there's a file the AI can use.
  const canRetry = plan.materials.some((material) => !material.error)

  return (
    <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-stone-200/70 sm:p-10">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-red-50 text-red-500"><AlertCircle className="size-7" /></span>
      <p className="mt-5 text-lg font-semibold">Couldn't make your plan</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-stone-500">{plan.error_message}</p>
      <div className="mx-auto max-w-md text-left"><UnreadFiles plan={plan} /></div>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {canRetry && <Button size="lg" onClick={() => router.post("/plan/generate")}><RotateCcw className="size-4" /> Try again</Button>}
        <Button size="lg" variant="secondary" onClick={startOver}>Start over</Button>
      </div>
    </div>
  )
}

function ReadyPlan({ plan, plansLeft, dailyMinutes, today }: { plan: Plan; plansLeft: number; dailyMinutes: number[]; today: string }) {
  const files = plan.materials.filter((material) => !material.error).length
  const total = plan.steps.reduce((sum, step) => sum + step.minutes, 0)

  const remove = () => {
    const left = plansLeft === 0 ? "You can't make another one after this." : `You can make ${plansLeft} more.`
    if (confirm(`Delete this plan and what you've ticked off? ${left}${plan.cards ? " Your lesson cards stay in your study sets." : ""}`)) startOver()
  }

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight break-words md:text-3xl">{plan.title}</h1>
          <p className="mt-1 text-stone-500">
            {plan.steps.length} steps from {files} file{files === 1 ? "" : "s"}, about {duration(total)} in all.
          </p>
        </div>
        <Button variant="ghost" onClick={remove} className="shrink-0">Delete plan</Button>
      </div>
      <UnreadFiles plan={plan} />
      <PlanTime plan={plan} dailyMinutes={dailyMinutes} today={today} />
      {plan.cards && plan.cards.total > 0 && <LessonCards cards={plan.cards} />}
      <PlanSteps plan={plan} today={today} />
    </>
  )
}

/** The cards made from the lessons' questions, and how many are due. */
function LessonCards({ cards: { deck_id, total, due } }: { cards: NonNullable<Plan["cards"]> }) {
  return (
    <Link href={due > 0 ? `/sets/${deck_id}/study?due=1` : `/sets/${deck_id}`}
      className="group mt-4 flex items-center gap-4 rounded-2xl bg-white p-5 ring-1 ring-stone-200/70 transition hover:ring-stone-900">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-marker text-stone-900"><Layers className="size-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{due > 0 ? `${due} lesson card${due === 1 ? "" : "s"} to review` : "Your lesson cards"}</span>
        <span className="block text-sm text-stone-500">
          {total} card{total === 1 ? "" : "s"} from the questions you've answered{due === 0 && ". Nothing to review right now"}.
        </span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-stone-900" />
    </Link>
  )
}
