import { useState } from "react"
import { Link, router } from "@inertiajs/react"
import { ArrowLeft, ArrowRight, BookOpen, Check, Compass, GitCompareArrows, GraduationCap, Lightbulb, ListChecks, PartyPopper, PencilLine, Target } from "lucide-react"
import { LessonPicture } from "@/components/LessonPicture"
import { Kind, Slides } from "@/components/Slides"
import { Button, LinkButton } from "@/components/ui"
import type { Example, Idea, Intro, LessonContent, LessonScreen, Mixup, NextStep, QuizScore, Story, Summary } from "@/lib/plan"

type Props = {
  step: { id: number; done: boolean }
  content: LessonContent
  /** How many questions the quiz has. */
  questions: number
  /** How the quiz went, or null until it's finished. */
  score: QuizScore | null
  nextStep: NextStep
}

/** A lesson, one screen at a time. It only teaches: the quiz is a page of its own, for after the lesson is completed. */
export function LessonPlayer({ step, content: { screens, outcomes, sources }, questions, score, nextStep }: Props) {
  // After the last screen there's one more, to complete the lesson.
  const last = screens.length
  const [at, goTo] = usePlace(step.id, last, step.done)
  const [saving, setSaving] = useState(false)
  const screen = screens[at]

  const complete = () => router.patch(`/plan/steps/${step.id}`, { done: true, from_lesson: true }, {
    onStart: () => setSaving(true), onFinish: () => setSaving(false),
  })

  return (
    <Slides label="Lesson progress" at={at} last={last} sources={sources} buttons={<>
      <Button size="lg" variant="ghost" onClick={() => goTo(at - 1)} className={at === 0 ? "invisible" : ""}><ArrowLeft className="size-4" /> Back</Button>
      {screen
        ? <Button size="lg" onClick={() => goTo(at + 1)}>Continue <ArrowRight className="size-4" /></Button>
        : step.done
          ? <NextLink step={nextStep} />
          : <Button size="lg" onClick={complete} disabled={saving}><Check className="size-4" /> Complete lesson</Button>}
    </>}>
      {/* The notes can be in a language that's written from right to left. */}
      {screen
        ? <Screen screen={screen} />
        : <Finish step={step} outcomes={outcomes} questions={questions} score={score} nextStep={nextStep} onReadAgain={() => goTo(0)} />}
    </Slides>
  )
}

export function NextLink({ step }: { step: NextStep }) {
  return (
    <Link href={step ? `/plan/steps/${step.id}` : "/plan"} className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-900 underline-offset-4 hover:underline">
      {step ? "Next step" : "Back to your plan"} <ArrowRight className="size-4" />
    </Link>
  )
}

/** Which screen the student is on. Kept in this browser, so the lesson opens where they left off. */
function usePlace(stepId: number, last: number, done: boolean) {
  const key = `lesson-${stepId}`
  const [at, setAt] = useState(() => (done ? last : Math.min(Number(localStorage.getItem(key)) || 0, last)))
  const goTo = (screen: number) => {
    localStorage.setItem(key, String(screen))
    setAt(screen)
  }
  return [at, goTo] as const
}

function Screen({ screen }: { screen: LessonScreen }) {
  switch (screen.type) {
    case "intro": return <><Kind icon={Compass}>Why it matters</Kind><IntroScreen intro={screen} /></>
    case "idea": return <><Kind icon={Lightbulb}>New idea</Kind><IdeaScreen idea={screen} /></>
    case "story": return <><Kind icon={BookOpen}>See it happen</Kind><StoryScreen story={screen} /></>
    case "mixup": return <><Kind icon={GitCompareArrows}>Easy to mix up</Kind><MixupScreen mixup={screen} /></>
    case "example": return <><Kind icon={PencilLine}>Worked example</Kind><ExampleScreen example={screen} /></>
    case "summary": return <><Kind icon={ListChecks}>Remember this</Kind><SummaryScreen summary={screen} /></>
  }
}

function IntroScreen({ intro }: { intro: Intro }) {
  return (
    <div dir="auto">
      <Text text={intro.text} className="text-lg" />
      <h2 className="mt-6 text-sm font-semibold text-stone-500">What you'll learn</h2>
      <ol className="mt-3 space-y-2.5">
        {intro.topics.map((topic, i) => <Numbered key={i} number={i + 1}>{topic}</Numbered>)}
      </ol>
    </div>
  )
}

function IdeaScreen({ idea }: { idea: Idea }) {
  return (
    <div dir="auto">
      <h2 className="text-xl font-bold tracking-tight break-words">{idea.heading}</h2>
      <Text text={idea.simple} highlight={idea.key} className="mt-3" />
      {idea.picture && <LessonPicture picture={idea.picture} />}
      {idea.how && <>
        <h3 className="mt-6 font-bold">How it works</h3>
        <Text text={idea.how} highlight={idea.key} className="mt-1.5" />
      </>}
      {idea.details && (
        <div className="mt-6 rounded-2xl bg-marker-soft p-4 sm:p-5">
          <h3 className="flex items-center gap-2 font-bold"><GraduationCap aria-hidden="true" className="size-4 shrink-0" /> For the exam</h3>
          <Text text={idea.details} highlight={idea.key} className="mt-1.5 text-sm" />
        </div>
      )}
    </div>
  )
}

function StoryScreen({ story }: { story: Story }) {
  return (
    <div dir="auto">
      {story.heading && <h2 className="text-xl font-bold tracking-tight break-words">{story.heading}</h2>}
      <Text text={story.text} className="mt-3" />
      {story.point && <Point>{story.point}</Point>}
    </div>
  )
}

function MixupScreen({ mixup: { picture, tip } }: { mixup: Mixup }) {
  return (
    <div dir="auto">
      <h2 className="text-xl font-bold tracking-tight break-words">{picture.items.map((item) => item.label).join(" or ")}</h2>
      <LessonPicture picture={picture} />
      {tip && <Point>{tip}</Point>}
    </div>
  )
}

function ExampleScreen({ example: { problem, steps, code, result } }: { example: Example }) {
  return (
    <div dir="auto">
      <h2 className="leading-relaxed font-semibold break-words whitespace-pre-line">{problem}</h2>
      <h3 className="mt-6 text-sm font-semibold text-stone-500">How to solve it</h3>
      <ol className="mt-3 space-y-3">
        {steps.map((text, i) => <Numbered key={i} number={i + 1}>{text}</Numbered>)}
      </ol>
      {code && <pre dir="ltr" tabIndex={0} aria-label="Code" className="mt-5 overflow-x-auto rounded-xl bg-[#121110] p-4 font-mono text-sm leading-relaxed text-[#bcd8c3]">{code}</pre>}
      {result && <Point>{result}</Point>}
    </div>
  )
}

function SummaryScreen({ summary }: { summary: Summary }) {
  return (
    <div dir="auto">
      <h2 className="text-xl font-bold tracking-tight">The whole lesson on one screen</h2>
      <dl className="mt-4 divide-y divide-stone-100">
        {summary.items.map((item, i) => (
          <div key={i} className="py-3">
            <dt className="font-bold break-words text-stone-900">{item.term}</dt>
            <dd className="mt-0.5 leading-relaxed break-words text-stone-700">{item.meaning}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Finish({ step, outcomes, questions, score, nextStep, onReadAgain }: Pick<Props, "step" | "questions" | "score" | "nextStep"> & { outcomes: string[]; onReadAgain: () => void }) {
  return (
    <div className="text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-marker text-stone-900"><PartyPopper className="size-7" /></span>
      <h2 role="status" className="mt-5 text-xl font-bold tracking-tight">{step.done ? "Lesson complete" : "That's the whole lesson"}</h2>
      {outcomes.length > 0 && (
        <>
          <p className="mt-1 text-sm text-stone-500">Now you can:</p>
          <ul dir="auto" className="mx-auto mt-3 max-w-sm space-y-2 text-start text-stone-700">
            {outcomes.map((outcome, i) => (
              <li key={i} className="flex gap-2.5"><Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-emerald-700" /><span className="min-w-0 break-words">{outcome}</span></li>
            ))}
          </ul>
        </>
      )}
      {step.done && questions > 0 && (
        <div className="mt-6 animate-fade-up rounded-2xl bg-marker-soft p-5 motion-reduce:animate-none">
          <p className="font-semibold text-stone-900">{score ? `You got ${score.right} of ${score.total} right in the quiz.` : "Want to check what you remember?"}</p>
          {!score && <p className="mt-1 text-sm text-stone-700">{questions} question{questions === 1 ? "" : "s"} about this lesson. You can also do it later.</p>}
          <LinkButton href={`/plan/steps/${step.id}/quiz`} className="mt-4"><Target className="size-4" /> {score ? "See your answers" : "Take the quiz"}</LinkButton>
        </div>
      )}
      {step.done && nextStep && <p className="mt-5 text-sm break-words text-stone-500">Next up: <span className="font-semibold text-stone-900">{nextStep.title}</span></p>}
      {step.done && <Button variant="ghost" className="mt-3" onClick={onReadAgain}>Read the lesson again</Button>}
    </div>
  )
}

/** Text, with one part of it marked if it's in there. Paragraphs have an empty line between them. */
function Text({ text, highlight = "", className = "" }: { text: string; highlight?: string; className?: string }) {
  const start = highlight ? text.indexOf(highlight) : -1
  return (
    <p className={`leading-relaxed break-words whitespace-pre-line text-stone-700 ${className}`}>
      {start < 0 ? text : <>
        {text.slice(0, start)}<mark className="rounded bg-marker box-decoration-clone px-1 font-semibold text-stone-900">{highlight}</mark>{text.slice(start + highlight.length)}
      </>}
    </p>
  )
}

/** The one sentence to take from a screen. */
function Point({ children }: { children: string }) {
  return <p className="mt-5 rounded-xl bg-marker-soft px-4 py-3 text-sm leading-relaxed font-semibold break-words text-stone-900">{children}</p>
}

function Numbered({ number, children }: { number: number; children: string }) {
  return (
    <li className="flex gap-3 text-stone-700">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-marker text-xs font-bold text-stone-900 tabular-nums">{number}</span>
      <span className="min-w-0 leading-relaxed break-words">{children}</span>
    </li>
  )
}
