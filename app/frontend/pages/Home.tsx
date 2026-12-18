import { Head, Link, usePage } from "@inertiajs/react"
import { ArrowRight, Brain, CheckCircle2, FileUp, Loader2, Sparkles } from "lucide-react"
import { AppLayout } from "@/components/AppLayout"
import { PdfUploader } from "@/components/PdfUploader"
import { NewSetButton } from "@/components/NewSetButton"
import { deckColour } from "@/components/ui"
import { countdownLabel, formatExamDate, ReadinessBar, urgencyClass, type ExamPlan } from "@/components/Exam"
import { greeting } from "@/lib/greeting"
import type { SharedProps } from "@/types"

const STEPS = [
  { icon: FileUp, title: "Upload", text: "Drop in your notes or slides." },
  { icon: Sparkles, title: "AI writes cards", text: "Questions from your own notes." },
  { icon: Brain, title: "Study", text: "Flip, test yourself, remember." },
]

type UpcomingExam = ExamPlan & { id: number; title: string }

export default function Home({ uploads_left, exams }: { uploads_left: number; exams: UpcomingExam[] }) {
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

      {exams.length > 0 && <UpcomingExams exams={exams} />}

      <PdfUploader uploadsLeft={uploads_left} />

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <div key={title} className="flex items-start gap-3 rounded-2xl bg-white p-4 ring-1 ring-stone-200/70">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-stone-100 text-stone-600">
              <Icon className="size-4.5" />
            </span>
            <div>
              <p className="text-sm font-semibold"><span className="text-stone-400">{i + 1}.</span> {title}</p>
              <p className="text-sm text-stone-500">{text}</p>
            </div>
          </div>
        ))}
      </div>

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
