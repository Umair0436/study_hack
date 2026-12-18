import { useCallback, useEffect, useState } from "react"
import { Head, Link, router, useForm } from "@inertiajs/react"
import { AlertCircle, ArrowRight, CalendarDays, CheckCircle2, GraduationCap, ChevronLeft, ChevronRight, FileText, Layers, Pencil, RotateCcw, Sparkles, Trash2 } from "lucide-react"
import { AppLayout } from "@/components/AppLayout"
import { Button, deckColour } from "@/components/ui"
import { FlipCard, type FlashCard } from "@/components/FlipCard"
import { countdownLabel, formatExamDate, ReadinessBar, urgencyClass, type ExamPlan } from "@/components/Exam"

type Deck = {
  id: number
  title: string
  status: "processing" | "ready" | "failed"
  error_message: string | null
  page_count: number | null
  word_count: number
  text_preview: string
  created_at: string
}

type Card = FlashCard

type LastSession = { total: number; known_first_try: number; percent: number; created_at: string } | null

export default function DeckShow({ deck, cards, last_session, exam, today }: {
  deck: Deck
  cards: Card[]
  last_session: LastSession
  exam: ExamPlan | null
  today: string
}) {
  const [generating, setGenerating] = useState(false)
  const colour = deckColour(deck.id)

  // While the AI works in the background, check back every 2 seconds.
  useEffect(() => {
    if (deck.status !== "processing") return
    const timer = setInterval(() => router.reload({ only: ["deck", "cards", "decks"] }), 2000)
    return () => clearInterval(timer)
  }, [deck.status])

  const generate = () => {
    router.post(`/sets/${deck.id}/generate`, {}, {
      onStart: () => setGenerating(true),
      onFinish: () => setGenerating(false),
    })
  }

  const remove = () => {
    if (confirm(`Delete "${deck.title}"? This can't be undone.`)) router.delete(`/sets/${deck.id}`)
  }

  return (
    <AppLayout activeDeckId={deck.id}>
      <Head title={deck.title} />

      <div className="flex items-start gap-4">
        <span className={`grid size-14 shrink-0 place-items-center rounded-2xl text-xl font-bold ${colour.bg} ${colour.text}`}>
          {deck.title.trim()[0]?.toUpperCase() ?? "D"}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight break-words md:text-3xl">{deck.title}</h1>
          <div className="mt-2 flex flex-wrap gap-2">
            {deck.page_count != null && (
              <Chip icon={<FileText className="size-3.5" />}>{deck.page_count} page{deck.page_count === 1 ? "" : "s"}</Chip>
            )}
            <Chip>{deck.word_count.toLocaleString()} words</Chip>
            {cards.length > 0 && <Chip icon={<Layers className="size-3.5" />}>{cards.length} cards</Chip>}
          </div>
        </div>
        <Button variant="danger" onClick={remove} aria-label="Delete study set" title="Delete study set" className="px-2.5">
          <Trash2 className="size-4" />
        </Button>
      </div>

      <div className="mt-10">
        {deck.status === "processing" && <Generating />}

        {deck.status === "failed" && (
          <StatusBox tone="error" icon={<AlertCircle className="size-7" />} title="Couldn't make flashcards" text={deck.error_message ?? undefined}>
            <Button size="lg" onClick={generate} disabled={generating}><RotateCcw className="size-4" /> Try again</Button>
          </StatusBox>
        )}

        {deck.status === "ready" && cards.length === 0 && (
          <StatusBox icon={<Sparkles className="size-7" />} title="Your notes are ready" text="Let the AI turn them into flashcards.">
            <Button size="lg" onClick={generate} disabled={generating}><Sparkles className="size-4" /> Make flashcards</Button>
          </StatusBox>
        )}

        {deck.status === "ready" && cards.length > 0 && (
          <ExamPanel deckId={deck.id} exam={exam} today={today} />
        )}

        {deck.status === "ready" && cards.length > 0 && (
          <StudyBanner deckId={deck.id} cardCount={cards.length} last={last_session} />
        )}

        {deck.status === "ready" && cards.length > 0 && (
          <CardViewer key={cards.map((c) => c.id).join("-")} cards={cards} onRegenerate={generate} generating={generating} />
        )}
      </div>
    </AppLayout>
  )
}

function ExamPanel({ deckId, exam, today }: { deckId: number; exam: ExamPlan | null; today: string }) {
  const [editing, setEditing] = useState(false)
  const form = useForm({ exam_on: exam?.exam_on ?? "" })

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    form.patch(`/sets/${deckId}`, { preserveScroll: true, onSuccess: () => setEditing(false) })
  }
  const clear = () => router.patch(`/sets/${deckId}`, { exam_on: "" }, { preserveScroll: true })

  const box = "mx-auto mb-4 max-w-xl rounded-2xl bg-white p-5 ring-1 ring-stone-200"

  if (editing) {
    return (
      <form onSubmit={save} className={box}>
        <label className="block">
          <span className="block text-sm font-semibold">When is your exam?</span>
          <span className="block text-sm text-stone-500">We'll spread the cards over the days you have left.</span>
          <input
            type="date"
            min={today}
            value={form.data.exam_on}
            onChange={(e) => form.setData("exam_on", e.target.value)}
            required
            autoFocus
            className="mt-3 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
          />
        </label>
        {form.errors.exam_on && <p className="mt-1.5 text-xs text-red-600">{form.errors.exam_on}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => { setEditing(false); form.reset(); form.clearErrors() }}>Cancel</Button>
          <Button type="submit" disabled={form.processing || !form.data.exam_on}>{form.processing ? "Saving…" : "Save date"}</Button>
        </div>
      </form>
    )
  }

  if (!exam) {
    return (
      <div className={`${box} flex items-center gap-4`}>
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-stone-100 text-stone-600">
          <CalendarDays className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Got an exam coming up?</p>
          <p className="text-sm text-stone-500">Set the date and get a study plan for each day.</p>
        </div>
        <Button variant="secondary" onClick={() => setEditing(true)} className="shrink-0">Set exam date</Button>
      </div>
    )
  }

  if (exam.days_left < 0) {
    return (
      <div className={`${box} flex flex-wrap items-center gap-4`}>
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-stone-100 text-stone-600">
          <CalendarDays className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Your exam was on {formatExamDate(exam.exam_on)}</p>
          <p className="text-sm text-stone-500">Hope it went well! Got another one?</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={clear}>Remove</Button>
          <Button variant="secondary" onClick={() => { form.setData("exam_on", ""); setEditing(true) }}>New date</Button>
        </div>
      </div>
    )
  }

  const allReady = exam.ready_count === exam.total

  return (
    <div className={box}>
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${urgencyClass(exam.days_left)}`}>{countdownLabel(exam.days_left)}</span>
        <span className="text-sm text-stone-500">{formatExamDate(exam.exam_on)}</span>
        <button
          onClick={() => setEditing(true)}
          aria-label="Change exam date"
          title="Change exam date"
          className="ml-auto rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-900"
        >
          <Pencil className="size-4" />
        </button>
      </div>

      <div className="mt-4 flex items-end justify-between gap-4">
        <p className="text-3xl font-bold tracking-tight">{exam.percent_ready}% <span className="text-base font-semibold text-stone-500">ready</span></p>
        <p className="pb-1 text-sm text-stone-500">You know {exam.ready_count} of {exam.total} cards</p>
      </div>
      <ReadinessBar percent={exam.percent_ready} className="mt-2" />

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-stone-100 pt-4">
        {exam.left_today > 0 ? (
          <>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Today: {exam.goal_today} card{exam.goal_today === 1 ? "" : "s"}</p>
              <p className="text-sm text-stone-500">
                {exam.done_today > 0 ? `${exam.done_today} done, ${exam.left_today} to go.` : "A few minutes a day keeps you on track for exam day."}
              </p>
            </div>
            <Link
              href={`/sets/${deckId}/study?today=1`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-black"
            >
              Study today's {exam.left_today} <ArrowRight className="size-4" />
            </Link>
          </>
        ) : (
          <p className="flex items-center gap-2 text-sm font-semibold text-stone-700">
            <CheckCircle2 className="size-4 text-emerald-600" />
            {allReady ? "You know every card. A full review before the exam will lock it in." : "Done for today. Come back tomorrow for the next ones."}
          </p>
        )}
      </div>
    </div>
  )
}

function StudyBanner({ deckId, cardCount, last }: { deckId: number; cardCount: number; last: LastSession }) {
  return (
    <div className="mx-auto mb-10 flex max-w-xl items-center gap-4 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-marker text-stone-900">
        <GraduationCap className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Test yourself</p>
        <p className="text-sm text-stone-500">
          {last
            ? `Last time: ${last.known_first_try}/${last.total} on the first try (${last.percent}%)`
            : `Go through all ${cardCount} cards and see what you know.`}
        </p>
      </div>
      <Link
        href={`/sets/${deckId}/study`}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-black"
      >
        {last ? "Study again" : "Start"} <ArrowRight className="size-4" />
      </Link>
    </div>
  )
}

function CardViewer({ cards, onRegenerate, generating }: { cards: Card[]; onRegenerate: () => void; generating: boolean }) {
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const card = cards[index]

  const go = useCallback((next: number) => {
    setFlipped(false)
    setIndex((next + cards.length) % cards.length)
  }, [cards.length])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === " ") { e.preventDefault(); setFlipped((f) => !f) }
      if (e.key === "ArrowRight") go(index + 1)
      if (e.key === "ArrowLeft") go(index - 1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [index, go])

  return (
    <div>
      <div className="mx-auto mb-3 flex max-w-xl items-center justify-between">
        <p className="text-sm font-semibold text-stone-500">
          Card <span className="text-stone-900">{index + 1}</span> of {cards.length}
        </p>
        <button
          onClick={onRegenerate}
          disabled={generating}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 disabled:opacity-50"
        >
          <RotateCcw className="size-3.5" /> New cards
        </button>
      </div>

      <FlipCard card={card} flipped={flipped} onFlip={() => setFlipped(!flipped)} />

      <div className="mx-auto mt-5 flex max-w-xl items-center justify-between">
        <Button variant="secondary" onClick={() => go(index - 1)} aria-label="Previous card" className="px-3">
          <ChevronLeft className="size-5" />
        </Button>
        <div className="flex gap-1.5">
          {cards.map((c, i) => (
            <button
              key={c.id}
              onClick={() => go(i)}
              aria-label={`Card ${i + 1}`}
              className={`h-2 rounded-full transition-all ${i === index ? "w-6 bg-stone-900" : "w-2 bg-stone-300 hover:bg-stone-400"}`}
            />
          ))}
        </div>
        <Button variant="secondary" onClick={() => go(index + 1)} aria-label="Next card" className="px-3">
          <ChevronRight className="size-5" />
        </Button>
      </div>
      <p className="mt-4 hidden text-center text-xs text-stone-400 md:block">Tip: use ← → to move and Space to flip</p>
    </div>
  )
}

function Generating() {
  return (
    <div className="rounded-3xl bg-white p-10 text-center ring-1 ring-stone-200/70">
      <div className="relative mx-auto h-24 w-36">
        <div className="absolute inset-x-4 top-0 h-20 rotate-[-8deg] animate-pulse rounded-2xl bg-stone-200" />
        <div className="absolute inset-x-2 top-1 h-20 rotate-[4deg] animate-pulse rounded-2xl bg-marker-soft [animation-delay:150ms]" />
        <div className="absolute inset-x-0 top-2 grid h-20 place-items-center rounded-2xl bg-marker text-stone-900 ring-1 ring-stone-900/10">
          <Sparkles className="size-7 animate-pulse" />
        </div>
      </div>
      <p className="mt-6 text-lg font-semibold">Making your flashcards…</p>
      <p className="mt-1 text-sm text-stone-500">The AI is reading your notes. This takes 10 to 30 seconds.</p>
    </div>
  )
}

function StatusBox({ icon, title, text, tone = "brand", children }: {
  icon: React.ReactNode
  title: string
  text?: string
  tone?: "brand" | "error"
  children?: React.ReactNode
}) {
  return (
    <div className="rounded-3xl bg-white p-10 text-center ring-1 ring-stone-200/70">
      <span className={`mx-auto grid size-16 place-items-center rounded-2xl ${tone === "error" ? "bg-red-50 text-red-500" : "bg-marker text-stone-900"}`}>
        {icon}
      </span>
      <p className="mt-5 text-lg font-semibold">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-md text-sm text-stone-500">{text}</p>}
      <div className="mt-6">{children}</div>
    </div>
  )
}

function Chip({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-stone-500 ring-1 ring-stone-200">
      {icon}
      {children}
    </span>
  )
}
