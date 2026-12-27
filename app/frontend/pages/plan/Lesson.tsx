import { useEffect, type ReactNode } from "react"
import { Head, Link, router } from "@inertiajs/react"
import { AlertCircle, ArrowLeft, ArrowRight, GraduationCap, RotateCcw } from "lucide-react"
import { AppLayout } from "@/components/AppLayout"
import { HackerScreen } from "@/components/HackerLoading"
import { LessonPlayer } from "@/components/LessonPlayer"
import { Button } from "@/components/ui"
import { duration, type LessonContent, type NextStep, type QuizScore } from "@/lib/plan"

type Step = { id: number; number: number; title: string; details: string; minutes: number; done: boolean }

type Lesson = {
  status: "processing" | "ready" | "failed"
  error_message: string | null
  content: LessonContent | null
  questions: number
  score: QuizScore | null
}

const LONGEST_TITLE = 24

export default function LessonShow({ plan_title, step, next_step, lesson, lessons_left, lessons_per_day }: {
  plan_title: string
  step: Step
  next_step: NextStep
  lesson: Lesson | null
  lessons_left: number
  lessons_per_day: number
}) {
  // While the AI writes the lesson, check back every 2 seconds.
  const making = lesson?.status === "processing"
  useEffect(() => {
    if (!making) return
    const timer = setInterval(() => router.reload({ only: ["lesson", "lessons_left"] }), 2000)
    return () => clearInterval(timer)
  }, [making])

  const start = () => router.post(`/plan/steps/${step.id}/lesson`)
  const title = step.title.length > LONGEST_TITLE ? `${step.title.slice(0, LONGEST_TITLE).trim()}…` : step.title

  return (
    <AppLayout>
      <Head title={step.title} />
      <div className="mx-auto max-w-2xl">
        {lesson?.content ? (
          // One line, so the lesson itself gets the room on a phone.
          <div className="flex items-center gap-2">
            <Link href="/plan" aria-label="Back to your plan" className="-ml-2 rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-900"><ArrowLeft className="size-4" /></Link>
            <h1 className="min-w-0 flex-1 truncate font-bold tracking-tight" title={step.title}>{step.title}</h1>
            {step.done && <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">Done</span>}
          </div>
        ) : (
          <>
            <Link href="/plan" className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-500 hover:text-stone-900">
              <ArrowLeft className="size-4" /> {plan_title}
            </Link>
            <h1 className="mt-3 text-2xl font-bold tracking-tight break-words md:text-3xl">{step.title}</h1>
            <p className="mt-1 text-sm text-stone-500">Step {step.number} · {duration(step.minutes)}{step.done && " · Done"}</p>
          </>
        )}

        <div className={lesson?.content ? "mt-3" : "mt-8"}>
          {making ? (
            <HackerScreen
              text="Turning this topic into a lesson. This usually takes less than a minute."
              lines={[`opening "${title}"`, "finding it in your notes", "turning it into plain words", "drawing the pictures", "writing the stories", "solving an example"]}
            />
          ) : lesson?.content ? (
            // Its own key, so the next lesson starts from its own first screen.
            <LessonPlayer key={step.id} step={step} content={lesson.content} questions={lesson.questions} score={lesson.score} nextStep={next_step} />
          ) : (
            <Box icon={lesson ? <AlertCircle className="size-7" /> : <GraduationCap className="size-7" />} error={Boolean(lesson)}
              title={lesson ? "Couldn't make this lesson" : "Learn this step"} text={lesson ? lesson.error_message ?? "" : step.details}>
              {lessons_left > 0
                ? <Button size="lg" onClick={start}>{lesson ? <><RotateCcw className="size-4" /> Try again</> : <>Start lesson <ArrowRight className="size-4" /></>}</Button>
                : <p className="text-sm font-semibold text-stone-700">You've had your {lessons_per_day} new lessons for today. You can still open the ones you've started, and get new ones tomorrow.</p>}
            </Box>
          )}
        </div>
      </div>
    </AppLayout>
  )
}

function Box({ icon, error, title, text, children }: { icon: ReactNode; error: boolean; title: string; text: string; children: ReactNode }) {
  return (
    <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-stone-200/70 sm:p-10">
      <span className={`mx-auto grid size-14 place-items-center rounded-2xl ${error ? "bg-red-50 text-red-500" : "bg-marker text-stone-900"}`}>{icon}</span>
      <p className="mt-5 text-lg font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-stone-500">{text}</p>
      <div className="mt-6 flex justify-center">{children}</div>
    </div>
  )
}
