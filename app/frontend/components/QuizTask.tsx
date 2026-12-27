import { useEffect, useRef, useState, type ReactNode } from "react"
import { AlertTriangle, Check, X } from "lucide-react"
import { Button } from "@/components/ui"
import { isRight, type ChoiceTask, type ExamTask, type QuizTask, type OrderTask, type Pick, type SortTask } from "@/lib/plan"

/** `picked` is undefined until the task is answered. The first answer counts, so there's no way back after that. */
type Props<Task> = { task: Task; picked?: Pick; onPick: (pick: Pick) => void }

const GOOD = "bg-emerald-100 text-emerald-700 ring-transparent"
const BAD = "bg-red-50 text-red-700 ring-transparent"
const OPTION = "flex w-full items-center gap-3 rounded-xl px-4 py-3 text-start text-sm ring-1 transition"

export function Task({ task, ...props }: Props<QuizTask>) {
  switch (task.type) {
    case "choice": return <Choice task={task} {...props} />
    case "order": return <Order task={task} {...props} />
    case "sort": return <Sort task={task} {...props} />
    case "exam": return <Exam task={task} {...props} />
  }
}

function Choice({ task, picked, onPick }: Props<ChoiceTask>) {
  const done = picked !== undefined

  return (
    <>
      <Question text={task.question} />
      <div className="mt-5 space-y-2">
        {task.options.map((option, i) => {
          const isAnswer = i === task.answer
          const look = !done ? "ring-stone-200 hover:ring-stone-900" : isAnswer ? GOOD : i === picked ? BAD : "text-stone-400 ring-stone-200"
          return (
            <button key={i} type="button" disabled={done} onClick={() => onPick(i)} className={`${OPTION} ${look}`}>
              <span className="min-w-0 flex-1 break-words">{option}</span>
              {done && isAnswer && <Mark right label="Right answer" />}
              {done && !isAnswer && i === picked && <Mark label="Your answer, wrong" />}
            </button>
          )
        })}
      </div>
      <Feedback task={task} picked={picked} />
    </>
  )
}

/** Tap the options in order. Tapping one again takes it out. */
function Order({ task, picked, onPick }: Props<OrderTask>) {
  const [order, setOrder] = useState<number[]>([])
  const tap = (option: number) => setOrder((all) => (all.includes(option) ? all.filter((other) => other !== option) : [...all, option]))

  if (Array.isArray(picked)) {
    return (
      <>
        <Question text={task.question} />
        <ol className="mt-5 space-y-2">
          {task.answer.map((option, place) => {
            const was = picked.indexOf(option)
            return (
              <li key={option} className={`${OPTION} ${was === place ? GOOD : BAD}`}>
                <Place>{place + 1}</Place>
                <span className="min-w-0 flex-1 break-words">{task.options[option]}</span>
                {was === place ? <Mark right label="Right place" /> : <span className="shrink-0 text-xs font-semibold">You: {was + 1}</span>}
              </li>
            )
          })}
        </ol>
        <Feedback task={task} picked={picked} />
      </>
    )
  }

  return (
    <>
      <Question text={task.question} hint="Tap them in order, from first to last." />
      <div className="mt-5 space-y-2">
        {task.options.map((option, i) => {
          const place = order.indexOf(i)
          return (
            <button key={i} type="button" aria-pressed={place >= 0} onClick={() => tap(i)}
              className={`${OPTION} ${place >= 0 ? "bg-marker-soft ring-stone-900" : "ring-stone-200 hover:ring-stone-900"}`}>
              <Place empty={place < 0}>{place >= 0 ? place + 1 : ""}</Place>
              <span className="min-w-0 flex-1 break-words">{option}</span>
            </button>
          )
        })}
      </div>
      <CheckButton left={task.options.length - order.length} onClick={() => onPick(order)} />
    </>
  )
}

/** Pick a group for every option. */
function Sort({ task, picked, onPick }: Props<SortTask>) {
  const [groups, setGroups] = useState<(number | null)[]>(() => task.options.map(() => null))
  const done = Array.isArray(picked)
  const chosen = done ? picked : groups

  return (
    <>
      <Question text={task.question} hint={done ? undefined : "Tap where each one belongs."} />
      <ul className="mt-5 space-y-2">
        {task.options.map((option, i) => (
          <li key={i} className="rounded-xl p-3.5 ring-1 ring-stone-200">
            <p id={`option-${i}`} className="text-sm break-words">{option}</p>
            <div role="group" aria-labelledby={`option-${i}`} className="mt-2.5 flex flex-wrap gap-2">
              {task.groups.map((group, g) => {
                const isAnswer = task.answer[i] === g
                const isChosen = chosen[i] === g
                const look = done
                  ? isAnswer ? GOOD : isChosen ? BAD : "text-stone-400 ring-stone-200"
                  : isChosen ? "bg-stone-900 text-white ring-stone-900" : "ring-stone-200 hover:ring-stone-900"
                return (
                  <button key={g} type="button" disabled={done} aria-pressed={isChosen}
                    onClick={() => setGroups((all) => all.map((other, n) => (n === i ? g : other)))}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-start text-sm font-semibold ring-1 transition ${look}`}>
                    {group}
                    {done && isAnswer && <Mark right label={isChosen ? "Right" : "It belongs here"} />}
                    {done && !isAnswer && isChosen && <Mark label="Your answer, wrong" />}
                  </button>
                )
              })}
            </div>
          </li>
        ))}
      </ul>
      {!done && <CheckButton left={groups.filter((group) => group === null).length} onClick={() => onPick(groups as number[])} />}
      <Feedback task={task} picked={picked} />
    </>
  )
}

/** A written question. The student answers it on their own, compares, and says how it went. */
function Exam({ task, picked, onPick }: Props<ExamTask>) {
  const done = picked !== undefined
  const [shown, setShown] = useState(done)

  return (
    <>
      <Question text={task.question} hint={shown ? undefined : "Answer it out loud or on paper first, like in the exam."} />
      {!shown && <Button size="lg" variant="secondary" className="mt-5" onClick={() => setShown(true)}>Show a good answer</Button>}
      {shown && (
        <div className="mt-5 animate-fade-up motion-reduce:animate-none">
          <p className="text-sm font-semibold">A good answer says:</p>
          <ul className="mt-3 space-y-2.5">
            {task.points.map((point, i) => (
              <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-stone-700">
                <Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-emerald-700" /><span className="min-w-0 break-words">{point}</span>
              </li>
            ))}
          </ul>
          {task.mistake && (
            <p className="mt-4 flex gap-2.5 rounded-xl bg-amber-100 px-4 py-3 text-sm leading-relaxed text-amber-700">
              <AlertTriangle aria-hidden="true" className="mt-1 size-4 shrink-0" />
              <span className="min-w-0 break-words"><b className="font-semibold">Common mistake:</b> {task.mistake}</span>
            </p>
          )}
          {!done && (
            <div className="mt-6">
              <p className="text-sm font-semibold">How did yours go?</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="lg" variant="secondary" onClick={() => onPick(0)}>I missed something</Button>
                <Button size="lg" onClick={() => onPick(1)}>I had it</Button>
              </div>
            </div>
          )}
        </div>
      )}
      <div role="status">
        {done && (
          <p className="mt-5 text-sm font-semibold">
            {isRight(task, picked) ? "Well done. You're ready for this one." : "That's what practice is for. It comes back as a card, so you get another go."}
          </p>
        )}
      </div>
    </>
  )
}

/** The question in bold, after the situation it's about, if there is one. */
function Question({ text, hint }: { text: string; hint?: string }) {
  const paragraphs = text.split("\n\n")
  return (
    <>
      {paragraphs.slice(0, -1).map((paragraph, i) => <p key={i} className="mb-3 leading-relaxed break-words whitespace-pre-line text-stone-700">{paragraph}</p>)}
      <h2 className="text-lg leading-snug font-bold break-words whitespace-pre-line">{paragraphs[paragraphs.length - 1]}</h2>
      {hint && <p className="mt-1.5 text-sm text-stone-500">{hint}</p>}
    </>
  )
}

function CheckButton({ left, onClick }: { left: number; onClick: () => void }) {
  return (
    <div className="mt-5 flex items-center gap-3">
      <Button size="lg" disabled={left > 0} onClick={onClick}>Check</Button>
      {left > 0 && <span className="text-sm text-stone-500">{left} to go</span>}
    </div>
  )
}

function Feedback({ task, picked }: { task: Exclude<QuizTask, ExamTask>; picked?: Pick }) {
  const right = picked !== undefined && isRight(task, picked)
  // Why their own pick was wrong, before why the right one is right.
  const note = task.type === "choice" && !right && typeof picked === "number" ? task.notes[picked] : null

  // Under a long task it would be out of sight, so bring it into view once the task is answered.
  const box = useRef<HTMLDivElement>(null)
  const answered = picked !== undefined
  const before = useRef(answered)
  useEffect(() => {
    if (answered && !before.current) box.current?.scrollIntoView({ block: "nearest" })
    before.current = answered
  }, [answered])

  // Always on the page, so screen readers say it when it fills up.
  // The margin leaves room for the buttons that stay at the bottom of the screen.
  return (
    <div ref={box} role="status" className="scroll-mb-24">
      {picked !== undefined && (
        <p className="mt-4 animate-fade-up rounded-xl bg-marker-soft px-4 py-3 text-sm leading-relaxed break-words text-stone-700 motion-reduce:animate-none">
          <span className="font-semibold text-stone-900">{right ? "Right." : "Not quite."}</span> {note} {task.why}
        </p>
      )}
    </div>
  )
}

function Place({ children, empty = false }: { children: ReactNode; empty?: boolean }) {
  return (
    <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums ${empty ? "ring-1 ring-stone-300" : "bg-stone-900 text-white"}`}>{children}</span>
  )
}

function Mark({ label, right = false }: { label: string; right?: boolean }) {
  const Icon = right ? Check : X
  return <><Icon aria-hidden="true" className="size-4 shrink-0" /><span className="sr-only">{label}</span></>
}
