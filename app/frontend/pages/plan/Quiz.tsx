import { Head, Link } from "@inertiajs/react"
import { ArrowLeft } from "lucide-react"
import { AppLayout } from "@/components/AppLayout"
import { QuizPlayer, type Answers } from "@/components/QuizPlayer"
import type { NextStep, QuizTask } from "@/lib/plan"

export default function QuizShow({ step, next_step, quiz, sources, answers }: {
  step: { id: number; title: string }
  next_step: NextStep
  quiz: QuizTask[]
  sources: string[]
  answers: Answers
}) {
  return (
    <AppLayout>
      <Head title={`Quiz: ${step.title}`} />
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center gap-2">
          <Link href={`/plan/steps/${step.id}`} aria-label="Back to the lesson" className="-ml-2 rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-900"><ArrowLeft className="size-4" /></Link>
          <h1 className="min-w-0 flex-1 truncate font-bold tracking-tight" title={step.title}>Quiz: {step.title}</h1>
        </div>
        <div className="mt-3">
          <QuizPlayer key={step.id} stepId={step.id} quiz={quiz} answers={answers} sources={sources} nextStep={next_step} />
        </div>
      </div>
    </AppLayout>
  )
}
