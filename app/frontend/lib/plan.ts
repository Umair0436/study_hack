export type QuizScore = { right: number; total: number }

export type PlanStep = {
  id: number
  title: string
  details: string
  minutes: number
  importance: "must" | "should" | "extra"
  material_id: number | null
  done: boolean
  /** Null until the student opens the step's lesson for the first time. */
  lesson: "processing" | "ready" | "failed" | null
  /** How the lesson's quiz went. Null until every question is answered. */
  quiz: QuizScore | null
}

export type PlanMaterial = {
  id: number
  title: string
  /** The study set it came from, if any. Its cards can be practised. */
  deck_id: number | null
  /** Why the file couldn't be read, or null. */
  error: string | null
}

export type PlanSchedule = {
  days: { date: string; step_ids: number[]; minutes: number }[]
  /** Steps there's no time for. */
  left_out: number[]
  /** When steps are left out: the daily time that would fit them all, or null if nothing does. */
  enough_minutes_per_day: number | null
  /** The first day with nothing new to learn, if there is one before the exam. */
  review_from: string | null
}

export type Plan = {
  title: string
  status: "processing" | "ready" | "failed"
  error_message: string | null
  exam_on: string | null
  days_left: number | null
  minutes_per_day: number
  materials: PlanMaterial[]
  steps: PlanStep[]
  /** The study set its lessons' quiz questions go in. Null until the first one is answered. */
  cards: { deck_id: number; total: number; due: number } | null
  /** Null without an exam ahead: then the plan is a checklist. */
  schedule: PlanSchedule | null
}

/** "45 min", "1 h", "1 h 30 min". */
export function duration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours > 0 && `${hours} h`, (rest > 0 || hours === 0) && `${rest} min`].filter(Boolean).join(" ")
}

export type Picture = {
  kind: "steps" | "cycle" | "timeline" | "layers" | "compare" | "parts"
  title: string
  /** Layers go from the bottom one up. `next` is what's between this moment and the next one, on a timeline. */
  items: { label: string; points: string[]; emoji: string | null; next: string }[]
}

/** Why the topic matters, and what the lesson is going to teach. */
export type Intro = { type: "intro"; text: string; topics: string[] }
/** What it is in everyday words, how it works, and what else an exam could ask. `key` is the part to highlight. Any of them can be empty. */
export type Idea = { type: "idea"; heading: string; simple: string; how: string; details: string; key: string; picture: Picture | null }
/** The idea before it, happening to somebody. */
export type Story = { type: "story"; heading: string; text: string; point: string }
/** Two terms that are easy to mix up. */
export type Mixup = { type: "mixup"; picture: Picture; tip: string }
/** `code` is empty when the topic isn't about code. */
export type Example = { type: "example"; problem: string; steps: string[]; code: string; result: string }

export type Summary = { type: "summary"; items: { term: string; meaning: string }[] }
export type LessonScreen = Intro | Idea | Story | Mixup | Example | Summary

/** `answer` is the position of the right option. `notes` says why each of the others is wrong. */
export type ChoiceTask = { type: "choice"; question: string; options: string[]; answer: number; why: string; notes: (string | null)[] }
/** `answer` is the options' positions in the right order. */
export type OrderTask = { type: "order"; question: string; options: string[]; answer: number[]; why: string }
/** `answer` is the position of each option's group. */
export type SortTask = { type: "sort"; question: string; options: string[]; groups: string[]; answer: number[]; why: string }
/** The student says how it went: 1 is right, 0 isn't. */
export type ExamTask = { type: "exam"; question: string; points: string[]; mistake: string; answer: number }

/** A quiz question. */
export type QuizTask = ChoiceTask | OrderTask | SortTask | ExamTask
/** What the student picked. It looks like the task's `answer`. */
export type Pick = number | number[]

export type LessonContent = {
  screens: LessonScreen[]
  /** What the student can do after the lesson, like "Explain why backups matter". */
  outcomes: string[]
  /** The files the lesson was made from. */
  sources: string[]
}

/** Where to go after a step. Null when that's back to the plan. */
export type NextStep = { id: number; title: string } | null

export function isRight(task: QuizTask, pick: Pick) {
  return JSON.stringify(pick) === JSON.stringify(task.answer)
}
