import { useState } from "react"
import { router } from "@inertiajs/react"
import { ArrowLeft, ArrowRight, GraduationCap, PartyPopper, Target } from "lucide-react"
import { NextLink } from "@/components/LessonPlayer"
import { NotSaved } from "@/components/NotSaved"
import { Task } from "@/components/QuizTask"
import { Kind, Slides } from "@/components/Slides"
import { Button } from "@/components/ui"
import { sendJSON } from "@/lib/api"
import { isRight, type NextStep, type Pick, type QuizTask } from "@/lib/plan"

/** What the student picked for each question. Missing or null until it's answered. */
export type Answers = (Pick | null)[]

type Props = { stepId: number; quiz: QuizTask[]; answers: Answers; sources: string[]; nextStep: NextStep }

/** The quiz for after a lesson, one question at a time. It opens where the student left off. */
export function QuizPlayer({ stepId, quiz, answers, sources, nextStep }: Props) {
  // After the last question there's one more screen, with how it went.
  const last = quiz.length
  const [at, setAt] = useState(() => quiz.reduce((next, _, i) => (answers[i] != null ? i + 1 : next), 0))
  const { pick, unsaved, retry } = useAnswers(stepId, answers)
  const task = quiz[at]

  return (
    <Slides label="Quiz progress" at={at} last={last} sources={sources}
      alert={unsaved.length > 0 && <NotSaved count={unsaved.length} what="answer" onRetry={retry} />}
      buttons={<>
        <Button size="lg" variant="ghost" onClick={() => setAt(at - 1)} className={at === 0 ? "invisible" : ""}><ArrowLeft className="size-4" /> Back</Button>
        {!task
          ? <NextLink step={nextStep} />
          : answers[at] == null
            ? <Button size="lg" variant="secondary" onClick={() => setAt(at + 1)}>Skip</Button>
            : <Button size="lg" onClick={() => setAt(at + 1)}>Continue <ArrowRight className="size-4" /></Button>}
      </>}>
      {task
        ? <>
            <Kind icon={task.type === "exam" ? GraduationCap : Target}>{task.type === "exam" ? "Exam practice" : `Question ${at + 1}`}</Kind>
            {/* The notes can be in a language that's written from right to left. */}
            <div dir="auto"><Task task={task} picked={answers[at] ?? undefined} onPick={(picked) => pick(at, picked)} /></div>
          </>
        : <Result quiz={quiz} answers={answers} saved={unsaved.length === 0} onGoTo={setAt} />}
    </Slides>
  )
}

/** Saves each answer as it's picked, and keeps track of the ones that didn't reach the app. */
function useAnswers(stepId: number, answers: Answers) {
  const [unsaved, setUnsaved] = useState<number[]>([])

  const save = async (question: number, picked: Pick) => {
    setUnsaved((all) => all.filter((other) => other !== question))
    const saved = await sendJSON("PATCH", `/plan/steps/${stepId}/quiz`, { question, pick: picked })
    if (!saved) setUnsaved((all) => [...all, question])
  }

  const pick = (question: number, picked: Pick) => {
    // Kept in the page itself, so it's still there after going back in the browser.
    router.replaceProp("answers", (all: Answers) =>
      Array.from({ length: Math.max(all.length, question + 1) }, (_, i) => (i === question ? picked : all[i] ?? null)))
    void save(question, picked)
  }

  return { pick, unsaved, retry: () => unsaved.forEach((question) => void save(question, answers[question]!)) }
}

function Result({ quiz, answers, saved, onGoTo }: { quiz: QuizTask[]; answers: Answers; saved: boolean; onGoTo: (question: number) => void }) {
  const skipped = quiz.flatMap((_, i) => (answers[i] == null ? [i] : []))
  const answered = quiz.length - skipped.length
  const right = quiz.filter((task, i) => answers[i] != null && isRight(task, answers[i])).length

  return (
    <div className="text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-marker text-stone-900"><PartyPopper className="size-7" /></span>
      <h2 className="mt-5 text-xl font-bold tracking-tight">
        {answered === 0 ? "No questions answered yet" : right === answered ? `All ${right} right` : `${right} of ${answered} right`}
      </h2>
      <div className="mx-auto mt-2 max-w-sm space-y-2 text-sm leading-relaxed text-stone-700">
        {answered > 0 && saved && <p>These questions are now cards, so they'll come back for review before you forget them.</p>}
        {skipped.length > 0 && (
          <p>
            You skipped {skipped.length} question{skipped.length === 1 ? "" : "s"}.{" "}
            <button type="button" onClick={() => onGoTo(skipped[0])} className="font-semibold text-stone-900 underline underline-offset-4">
              Go back to {skipped.length === 1 ? "it" : "the first one"}
            </button>
          </p>
        )}
      </div>
    </div>
  )
}
