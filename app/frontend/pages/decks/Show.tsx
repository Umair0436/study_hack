import { useCallback, useEffect, useState } from "react"
import { Head, Link, router, useForm } from "@inertiajs/react"
import { AlertCircle, ArrowRight, CalendarDays, CheckCircle2, ClipboardPaste, GraduationCap, ChevronLeft, ChevronRight, FileText, Layers, Loader2, Pencil, Plus, RotateCcw, Sparkles, Trash2 } from "lucide-react"
import { AppLayout } from "@/components/AppLayout"
import { Button, deckColour } from "@/components/ui"
import { FlipCard, type FlashCard } from "@/components/FlipCard"
import { ImportCards } from "@/components/ImportCards"
import { countdownLabel, formatExamDate, ReadinessBar, urgencyClass, type ExamPlan } from "@/components/Exam"

type Deck = {
  id: number
  title: string
  status: "processing" | "ready" | "failed"
  error_message: string | null
  page_count: number | null
  page_from: number | null
  page_to: number | null
  /** "slide" for PowerPoint files, "page" otherwise. */
  page_unit: "page" | "slide"
  /** Made from pasted cards, so there are no notes for the AI to use. */
  pasted: boolean
  word_count: number
  text_preview: string
  created_at: string
}

type Card = FlashCard

type LastSession = { total: number; known_first_try: number; percent: number; created_at: string } | null

export default function DeckShow({ deck, cards, due_count, new_count, last_session, exam, today }: {
  deck: Deck
  cards: Card[]
  due_count: number
  new_count: number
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
              <Chip icon={<FileText className="size-3.5" />}>
                {deck.page_from != null
                  ? `${deck.page_unit === "slide" ? "Slides" : "Pages"} ${deck.page_from}–${deck.page_to} of ${deck.page_count}`
                  : `${deck.page_count} ${deck.page_unit}${deck.page_count === 1 ? "" : "s"}`}
              </Chip>
            )}
            {!deck.pasted && <Chip>{deck.word_count.toLocaleString()} words</Chip>}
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
          <EmptySet deckId={deck.id} pasted={deck.pasted} onGenerate={generate} generating={generating} />
        )}

        {deck.status === "ready" && cards.length > 0 && (
          <ExamPanel deckId={deck.id} exam={exam} today={today} />
        )}

        {deck.status === "ready" && cards.length > 0 && (
          <StudyBanner
            deckId={deck.id}
            cardCount={cards.length}
            dueCount={due_count}
            newCount={cards.some((c) => !c.new) ? new_count : 0}
            last={last_session}
          />
        )}

        {deck.status === "ready" && cards.length > 0 && (
          <CardViewer key={cards.map((c) => c.id).join("-")} cards={cards} onRegenerate={deck.pasted ? undefined : generate} generating={generating} />
        )}

        {deck.status === "ready" && cards.length > 0 && (
          <CardList deckId={deck.id} cards={cards} today={today} canRewrite={!deck.pasted} />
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

function StudyBanner({ deckId, cardCount, dueCount, newCount, last }: {
  deckId: number
  cardCount: number
  dueCount: number
  newCount: number
  last: LastSession
}) {
  if (dueCount + newCount > 0) {
    const plural = (n: number) => (n === 1 ? "" : "s")
    const title = dueCount > 0
      ? `${dueCount} card${plural(dueCount)} to review${newCount > 0 ? ` · ${newCount} new` : ""}`
      : `${newCount} new card${plural(newCount)} to learn`
    return (
      <div className="mx-auto mb-10 flex max-w-xl flex-wrap items-center gap-4 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-marker text-stone-900">
          <GraduationCap className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{title}</p>
          <p className="text-sm text-stone-500">Cards come back just before you'd forget them.</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Link
            href={`/sets/${deckId}/study`}
            className="inline-flex items-center rounded-xl px-3 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-100"
          >
            Study all
          </Link>
          <Link
            href={`/sets/${deckId}/study?due=1`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-black"
          >
            {dueCount > 0 ? "Review" : "Learn"} <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    )
  }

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

function CardViewer({ cards, onRegenerate, generating }: { cards: Card[]; onRegenerate?: () => void; generating: boolean }) {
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
        {onRegenerate && (
          <button
            onClick={onRegenerate}
            disabled={generating}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 disabled:opacity-50"
          >
            <RotateCcw className="size-3.5" /> New cards
          </button>
        )}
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

/** "New", "Due today", "Due tomorrow", "Due in 5 days" for a card. */
function dueLabel(card: Card, today: string) {
  if (card.new || !card.due_on) return { text: "New", className: "bg-stone-100 text-stone-500" }
  const days = Math.round((Date.parse(card.due_on) - Date.parse(today)) / 86_400_000)
  if (days <= 0) return { text: "Due today", className: "bg-orange-100 text-orange-700" }
  if (days === 1) return { text: "Due tomorrow", className: "bg-sky-50 text-sky-700" }
  return { text: `Due in ${days} days`, className: "bg-emerald-50 text-emerald-700" }
}

/** Every card in the set, so you can fix the AI's mistakes, ask for a better card, or add your own. */
function CardList({ deckId, cards, today, canRewrite }: { deckId: number; cards: Card[]; today: string; canRewrite: boolean }) {
  const [editingId, setEditingId] = useState<number | "new" | "import" | null>(null)
  const [rewritingId, setRewritingId] = useState<number | null>(null)

  const rewrite = (card: Card) => {
    router.post(`/sets/${deckId}/cards/${card.id}/regenerate`, {}, {
      preserveScroll: true,
      onStart: () => setRewritingId(card.id),
      onFinish: () => setRewritingId(null),
    })
  }

  const remove = (card: Card) => {
    if (confirm("Delete this card? This can't be undone.")) {
      router.delete(`/sets/${deckId}/cards/${card.id}`, { preserveScroll: true })
    }
  }

  return (
    <section className="mx-auto mt-14 max-w-xl">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400">All cards</h2>
        <div className="flex gap-1">
          <Button variant="ghost" onClick={() => setEditingId("import")} disabled={editingId === "import"} className="px-2.5 py-1.5">
            <ClipboardPaste className="size-4" /> Paste many
          </Button>
          <Button variant="ghost" onClick={() => setEditingId("new")} disabled={editingId === "new"} className="px-2.5 py-1.5">
            <Plus className="size-4" /> Add card
          </Button>
        </div>
      </div>

      <ul className="divide-y divide-stone-100 rounded-2xl bg-white ring-1 ring-stone-200">
        {editingId === "import" && (
          <li className="p-4">
            <ImportCards deckId={deckId} onDone={() => setEditingId(null)} />
          </li>
        )}
        {editingId === "new" && (
          <li className="p-4">
            <CardForm deckId={deckId} onDone={() => setEditingId(null)} />
          </li>
        )}
        {cards.map((card, i) => {
          const due = dueLabel(card, today)
          const rewriting = rewritingId === card.id
          return (
            <li key={card.id} className="group p-4">
              {editingId === card.id ? (
                <CardForm deckId={deckId} card={card} onDone={() => setEditingId(null)} />
              ) : (
                <div className={`flex gap-3 ${rewriting ? "opacity-50" : ""}`}>
                  <span className="w-5 shrink-0 pt-0.5 text-right text-xs font-semibold tabular-nums text-stone-400">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold break-words">{card.question}</p>
                    <p className="mt-1 text-sm text-stone-500 break-words">{card.answer}</p>
                    <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${due.className}`}>{due.text}</span>
                  </div>
                  <div className="flex shrink-0 items-start gap-0.5 opacity-100 transition md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                    <IconButton label="Edit card" onClick={() => setEditingId(card.id)} disabled={rewriting}>
                      <Pencil className="size-4" />
                    </IconButton>
                    {canRewrite && (
                      <IconButton label="Ask the AI for a better card" onClick={() => rewrite(card)} disabled={rewritingId !== null}>
                        {rewriting ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                      </IconButton>
                    )}
                    <IconButton label="Delete card" onClick={() => remove(card)} disabled={rewriting} danger>
                      <Trash2 className="size-4" />
                    </IconButton>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Edits a card, or adds a new one when no card is given. */
function CardForm({ deckId, card, onDone }: { deckId: number; card?: Card; onDone: () => void }) {
  const form = useForm({ question: card?.question ?? "", answer: card?.answer ?? "" })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const options = { preserveScroll: true, onSuccess: onDone }
    if (card) form.patch(`/sets/${deckId}/cards/${card.id}`, options)
    else form.post(`/sets/${deckId}/cards`, options)
  }

  const box = "mt-1.5 w-full resize-y rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm focus:border-brand-500 focus:ring-4 focus:ring-brand-100"

  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block">
        <span className="text-sm font-medium text-stone-700">Question</span>
        <textarea
          value={form.data.question}
          onChange={(e) => form.setData("question", e.target.value)}
          rows={2}
          maxLength={2000}
          required
          autoFocus
          className={box}
        />
        {form.errors.question && <span className="mt-1 block text-xs text-red-600">{form.errors.question}</span>}
      </label>
      <label className="block">
        <span className="text-sm font-medium text-stone-700">Answer</span>
        <textarea
          value={form.data.answer}
          onChange={(e) => form.setData("answer", e.target.value)}
          rows={3}
          maxLength={2000}
          required
          className={box}
        />
        {form.errors.answer && <span className="mt-1 block text-xs text-red-600">{form.errors.answer}</span>}
      </label>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={form.processing || !form.data.question.trim() || !form.data.answer.trim()}>
          {form.processing ? "Saving…" : card ? "Save card" : "Add card"}
        </Button>
      </div>
    </form>
  )
}

function IconButton({ label, onClick, disabled, danger, children }: {
  label: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`rounded-lg p-1.5 text-stone-400 transition disabled:opacity-40 ${danger ? "hover:bg-red-50 hover:text-red-600" : "hover:bg-stone-100 hover:text-stone-900"}`}
    >
      {children}
    </button>
  )
}

/** A set with no cards yet: let the AI make them from the notes, or paste your own. */
function EmptySet({ deckId, pasted, onGenerate, generating }: {
  deckId: number
  pasted: boolean
  onGenerate: () => void
  generating: boolean
}) {
  const [pasting, setPasting] = useState(pasted)

  if (pasting) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl bg-white p-6 ring-1 ring-stone-200/70">
        <p className="mb-4 text-lg font-semibold">{pasted ? "No cards yet" : "Paste your own cards"}</p>
        <ImportCards deckId={deckId} onDone={pasted ? undefined : () => setPasting(false)} />
      </div>
    )
  }

  return (
    <StatusBox icon={<Sparkles className="size-7" />} title="Your notes are ready" text="Let the AI turn them into flashcards.">
      <div className="flex flex-col items-center gap-3">
        <Button size="lg" onClick={onGenerate} disabled={generating}><Sparkles className="size-4" /> Make flashcards</Button>
        <button type="button" onClick={() => setPasting(true)} className="text-sm font-semibold text-stone-500 hover:text-stone-900">
          or paste your own cards
        </button>
      </div>
    </StatusBox>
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
