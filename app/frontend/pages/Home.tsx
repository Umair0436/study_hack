import { useState } from "react"
import { Head, Link, usePage } from "@inertiajs/react"
import { ArrowRight, CheckCircle2, Flame, ListChecks, Loader2 } from "lucide-react"
import { AppLayout } from "@/components/AppLayout"
import { PdfUploader } from "@/components/PdfUploader"
import { ImportCards } from "@/components/ImportCards"
import { NewSetButton } from "@/components/NewSetButton"
import { deckColour } from "@/components/ui"
import { countdownLabel, formatExamDate, ReadinessBar, urgencyClass, type ExamPlan } from "@/components/Exam"
import { greeting } from "@/lib/greeting"
import type { SharedProps } from "@/types"

const STEPS = [
  { title: "Upload your notes", text: "PDFs, slides or docs. Just drop them in." },
  { title: "Get flashcards", text: "Your notes become cards in seconds." },
  { title: "Study & remember", text: "Flip, test yourself and review on time." },
]

type UpcomingExam = ExamPlan & { id: number; title: string }

type DailyReview = {
  total: number
  streak: number
  studied_today: boolean
  done_today: number
  goal: number
  goal_reached: boolean
  items: { id: number; title: string; count: number; mode: "today" | "due" }[]
}

/** The course study plan in short, or null when there isn't one. */
type PlanSummary = {
  title: string
  status: "processing" | "ready" | "failed"
  total: number
  done: number
  /** Steps still to do today, or null without an exam ahead. */
  today_left: number | null
  next_step: string | null
  days_left: number | null
} | null

export default function Home({ sets_left, exams, plan, review }: {
  sets_left: number
  exams: UpcomingExam[]
  plan: PlanSummary
  review: DailyReview
}) {
  const { current_user, decks } = usePage<SharedProps>().props
  const firstName = current_user?.name.split(" ")[0]

  return (
    <AppLayout wide>
      <Head title="StudyHack" />

      {/* On desktop the greeting lives in the top bar. */}
      <p className="text-base font-semibold text-stone-500 md:hidden">{greeting(firstName)}</p>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="mt-1 text-3xl md:mt-0 font-bold tracking-tight md:text-4xl">What are we <span className="bg-marker px-1">studying</span> today?</h1>
          <p className="mt-2 text-stone-500">Upload your notes and get flashcards in seconds.</p>
        </div>
        <NewSetButton onDashboard />
      </div>

      <div className="mx-auto max-w-4xl">

      {(decks.length > 0 || review.streak > 0) && <TodayPanel review={review} />}

      <PlanCard plan={plan} />

      {exams.length > 0 && <UpcomingExams exams={exams} />}

      <PdfUploader setsLeft={sets_left} />
      <PasteNewSet />

      <section className="mt-10">
        <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">How it works</p>
        <ol className="mt-4 grid gap-6 sm:grid-cols-3 sm:gap-8">
          {STEPS.map(({ title, text }, i) => (
            <li key={title} className="border-t-2 border-stone-900 pt-4">
              <span className="text-sm font-bold tabular-nums text-stone-400">0{i + 1}</span>
              <p className="mt-1 text-lg font-bold tracking-tight text-stone-900">{title}</p>
              <p className="mt-1 text-sm leading-relaxed text-stone-500">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {decks.length > 0 && (
        <section className="mt-14">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-bold tracking-tight">Recent study sets</h2>
            <Link href="/sets" className="text-sm font-semibold text-stone-500 hover:text-stone-900">See all</Link>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {decks.slice(0, 6).map((deck) => {
              const colour = deckColour(deck.id)
              return (
                <Link
                  key={deck.id}
                  href={`/sets/${deck.id}`}
                  className="group relative overflow-hidden rounded-2xl bg-white p-5 ring-1 ring-stone-200/70 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-stone-200/70"
                >
                  <span className={`absolute inset-x-0 top-0 h-1 ${colour.solid}`} />
                  <span className={`grid size-10 place-items-center rounded-xl text-sm font-bold ${colour.bg} ${colour.text}`}>
                    {deck.title.trim()[0]?.toUpperCase() ?? "D"}
                  </span>
                  <p className="mt-4 line-clamp-2 font-semibold text-stone-900">{deck.title}</p>
                  <div className="mt-3 flex items-center justify-between text-sm text-stone-400">
                    {deck.status === "processing" ? (
                      <span className="inline-flex items-center gap-1.5 text-stone-600"><Loader2 className="size-3.5 animate-spin" /> Making cards</span>
                    ) : deck.status === "failed" ? (
                      <span className="text-red-500">Needs a retry</span>
                    ) : (
                      <span>{deck.card_count} card{deck.card_count === 1 ? "" : "s"}</span>
                    )}
                    <ArrowRight className="size-4 transition group-hover:translate-x-0.5 group-hover:text-stone-900" />
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}
      </div>
    </AppLayout>
  )
}

/** Today's part of the course study plan, or an invitation to make one. */
function PlanCard({ plan }: { plan: PlanSummary }) {
  const steps = (n: number) => `${n} step${n === 1 ? "" : "s"}`

  let title = "Studying for a whole course?"
  let text = "Give us all your files and get a step-by-step plan."
  if (plan?.status === "processing") {
    title = "Making your study plan…"
    text = "Putting your course in the best order to study."
  } else if (plan?.status === "failed") {
    title = "Your study plan needs a retry"
    text = "Open it to try again."
  } else if (plan && plan.done === plan.total) {
    title = plan.title
    text = `All ${steps(plan.total)} done. Nice work!`
  } else if (plan) {
    title = plan.title
    text = plan.today_left === 0
      ? "Today's steps are done. See you tomorrow!"
      : `${plan.today_left == null ? "Next" : `${steps(plan.today_left)} today`}: ${plan.next_step}`
  }

  return (
    <Link href="/plan" className="group mb-10 flex items-center gap-4 rounded-2xl bg-white p-5 ring-1 ring-stone-200/70 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-stone-200/70">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-marker text-stone-900">
        {plan?.status === "processing" ? <Loader2 className="size-5 animate-spin" /> : <ListChecks className="size-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-stone-900">{title}</p>
        <p className="line-clamp-2 text-sm text-stone-500">{text}</p>
      </div>
      {plan?.status === "ready" && <span className="shrink-0 text-sm font-semibold tabular-nums text-stone-500">{plan.done}/{plan.total}</span>}
      <ArrowRight className="size-4 shrink-0 text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-stone-900" />
    </Link>
  )
}

function UpcomingExams({ exams }: { exams: UpcomingExam[] }) {
  return (
    <section className="mb-10">
      <h2 className="text-lg font-bold tracking-tight">Upcoming exams</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {exams.map((exam) => (
          <Link
            key={exam.id}
            href={`/sets/${exam.id}`}
            className="group rounded-2xl bg-white p-5 ring-1 ring-stone-200/70 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-stone-200/70"
          >
            <div className="flex items-center gap-2">
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${urgencyClass(exam.days_left)}`}>{countdownLabel(exam.days_left)}</span>
              <span className="text-xs text-stone-400">{formatExamDate(exam.exam_on)}</span>
            </div>
            <p className="mt-3 truncate font-semibold text-stone-900">{exam.title}</p>
            <div className="mt-3 flex items-baseline justify-between text-sm">
              <span className="font-semibold">{exam.percent_ready}% ready</span>
              <span className="text-stone-500">{exam.ready_count}/{exam.total} cards</span>
            </div>
            <ReadinessBar percent={exam.percent_ready} className="mt-1.5" />
            <p className="mt-3 flex items-center gap-1.5 text-sm text-stone-500">
              {exam.left_today > 0 ? (
                <>Today: <span className="font-semibold text-stone-900">{exam.left_today} card{exam.left_today === 1 ? "" : "s"}</span> to study <ArrowRight className="ml-auto size-4 transition group-hover:translate-x-0.5 group-hover:text-stone-900" /></>
              ) : (
                <><CheckCircle2 className="size-4 text-emerald-600" /> Done for today</>
              )}
            </p>
          </Link>
        ))}
      </div>
    </section>
  )
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`
}

/** Today's reviews across every study set, plus the study streak. */
function TodayPanel({ review }: { review: DailyReview }) {
  const { total, streak, studied_today, done_today, goal, goal_reached, items } = review
  const first = items[0]

  const heading = goal_reached
    ? "Done for today 🎉"
    : total > 0 ? <>{plural(total, "card")} to review</> : studied_today ? "All caught up for today" : "Nothing due today"
  const subtext = goal_reached
    ? `You reviewed ${plural(done_today, "card")} and hit your goal. See you tomorrow!`
    : total > 0
      ? done_today > 0 ? `${done_today} of ${goal} done. Keep going!` : "A few minutes now keeps them in your memory."
      : studied_today ? "Nice work. Come back tomorrow to keep it going." : "New reviews show up here when cards are due."

  return (
    <section className="mb-10 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200/70" aria-labelledby="today-heading">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Today</p>
          <h2 id="today-heading" className="mt-1 text-2xl font-bold tracking-tight">{heading}</h2>
          <p className="mt-1 text-sm text-stone-500">{subtext}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <GoalRing done={done_today} goal={goal} />
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${
              streak > 0 ? "bg-orange-100 text-orange-700" : "bg-stone-100 text-stone-500"
            }`}
            title={streak > 0 && !studied_today ? "Study today to keep your streak" : undefined}
          >
            <Flame className="size-4" /> {streak > 0 ? `${plural(streak, "day")} streak` : "No streak yet"}
          </span>
          {first && !goal_reached && (
            <Link
              href={`/sets/${first.id}/study?${first.mode}=1`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-700"
            >
              Start <ArrowRight className="size-4" />
            </Link>
          )}
        </div>
      </div>
      {items.length > 0 && goal_reached && (
        <p className="border-t border-stone-100 px-5 pt-3 text-xs font-semibold uppercase tracking-wider text-stone-400">Extra practice</p>
      )}
      {items.length > 0 && (
        <ul className="divide-y divide-stone-100 border-t border-stone-100">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/sets/${item.id}/study?${item.mode}=1`}
                className="group flex items-center gap-3 px-5 py-3 text-sm transition hover:bg-stone-50"
              >
                <span className={`size-2 shrink-0 rounded-full ${deckColour(item.id).solid}`} />
                <span className="min-w-0 flex-1 truncate font-medium text-stone-900">{item.title}</span>
                <span className="text-stone-500">{plural(item.count, "card")}</span>
                <ArrowRight className="size-4 text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-stone-900" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** A ring that fills up as you get through today's goal. */
function GoalRing({ done, goal }: { done: number; goal: number }) {
  const r = 18
  const circumference = 2 * Math.PI * r
  const ratio = Math.min(done / goal, 1)
  const reached = done >= goal

  return (
    <div className="relative size-12 shrink-0" role="img" aria-label={`Daily goal: ${Math.min(done, goal)} of ${goal} cards`} title={`Daily goal: ${goal} cards`}>
      <svg viewBox="0 0 44 44" className="size-12 -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" strokeWidth="5" className="stroke-stone-100" />
        <circle
          cx="22" cy="22" r={r} fill="none" strokeWidth="5" strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
          className={`transition-[stroke-dashoffset] duration-700 ${reached ? "stroke-emerald-500" : "stroke-stone-900"}`}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[11px] font-bold tabular-nums">
        {reached ? <CheckCircle2 className="size-5 text-emerald-600" /> : `${done}/${goal}`}
      </span>
    </div>
  )
}

/** For students who already have their questions and answers: make a set by pasting them. */
function PasteNewSet() {
  const { errors } = usePage<{ errors: Record<string, string> }>().props
  // Stay open after a failed try, so the error shows next to what was typed.
  const [open, setOpen] = useState(Boolean(errors?.title || errors?.text))

  if (!open) {
    return (
      <p className="mt-3 text-center text-sm text-stone-500">
        No file?{" "}
        <button type="button" onClick={() => setOpen(true)} className="font-semibold text-stone-900 underline-offset-4 hover:underline">
          Paste your own cards
        </button>
      </p>
    )
  }

  return (
    <section className="mt-4 rounded-2xl bg-white p-5 ring-1 ring-stone-200/70" aria-label="Make a set from pasted cards">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold">Make a set from your own cards</h2>
          <p className="text-sm text-stone-500">Doesn't use one of your uploads.</p>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="text-sm font-semibold text-stone-500 hover:text-stone-900">Close</button>
      </div>
      <ImportCards />
    </section>
  )
}
