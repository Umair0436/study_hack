import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Head, Link, router } from "@inertiajs/react"
import { CheckCircle2, RotateCcw, X } from "lucide-react"
import { Button } from "@/components/ui"
import { FlipCard, type FlashCard, type Rating } from "@/components/FlipCard"
import { NotSaved } from "@/components/NotSaved"
import { sendJSON } from "@/lib/api"

type Props = {
  deck: { id: number; title: string }
  cards: FlashCard[]
  /** "today" studies just today's cards from the exam plan; "due" the cards due for review. */
  mode: "today" | "due" | "all"
  /** Cards that counted today across every set (before this page), and the student's daily goal. */
  daily_goal: { done_today: number; goal: number }
}

type Goal = { done: number; goal: number }
type Review = { cardId: number; rating: Rating }

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// Two simple choices. Behind the scenes "Knew it" counts as good and "Didn't know" as again,
// and the app works out when each card comes back.
const CHOICES: { rating: Rating; label: string; key: string }[] = [
  { rating: "again", label: "Didn't know", key: "1" },
  { rating: "good", label: "Knew it", key: "2" },
]

/** "Now", "1 day", "3 days", "2 wk", "3 mo" — when a card comes back for a rating. */
function intervalLabel(days: number) {
  if (days <= 0) return "Now"
  if (days === 1) return "1 day"
  if (days < 14) return `${days} days`
  if (days < 60) return `${Math.round(days / 7)} wk`
  if (days < 365) return `${Math.round(days / 30)} mo`
  return "1 yr"
}

/** Saves each rating as it's given, and keeps the ones that didn't reach the app so they can be sent again. */
function useReviews(deckId: number) {
  const [saving, setSaving] = useState(0)
  const [unsaved, setUnsaved] = useState<Review[]>([])

  // One after another, so a card rated twice is saved in the right order.
  const send = useCallback(async (reviews: Review[]) => {
    setSaving((n) => n + reviews.length)
    for (const review of reviews) {
      const saved = await sendJSON("POST", `/sets/${deckId}/cards/${review.cardId}/review`, { rating: review.rating })
      if (!saved) setUnsaved((all) => [...all, review])
      setSaving((n) => n - 1)
    }
  }, [deckId])

  const retry = () => {
    setUnsaved([])
    void send(unsaved)
  }

  return { send, retry, unsaved, allSaved: saving === 0 && unsaved.length === 0 }
}

/**
 * Study mode: one card at a time. Say whether you knew it; that decides when it comes back
 * (spaced repetition). Cards you didn't know go to the back of the line and come back
 * until you know them. Ends with a score.
 */
export default function Study({ deck, cards, mode, daily_goal }: Props) {
  // Which cards this round uses: all of them, or only the ones missed last round.
  const [roundCards, setRoundCards] = useState(cards)
  const [round, setRound] = useState(0)
  // New and due cards count toward today's goal, once each, like they do on the server.
  // The page's props refresh when a round's score is saved, and then already include these cards.
  const [startDone] = useState(daily_goal.done_today)
  const [countedIds, setCountedIds] = useState<Set<number>>(new Set())
  // Kept here, not in the round, so starting another round doesn't lose the ones that weren't saved.
  const { send, retry, unsaved, allSaved } = useReviews(deck.id)
  const goal = { done: Math.max(daily_goal.done_today, startDone + countedIds.size), goal: daily_goal.goal }

  return (
    <div className="flex min-h-screen flex-col">
      <Head title={`Study · ${deck.title}`} />
      <StudyRound
        key={round}
        deck={deck}
        cards={roundCards}
        mode={mode}
        isFullDeck={roundCards.length === cards.length}
        goal={goal}
        repeats={roundCards.filter((c) => !c.counts || countedIds.has(c.id)).length}
        allSaved={allSaved}
        notSaved={unsaved.length > 0 && <NotSaved count={unsaved.length} what="card" onRetry={retry} />}
        onRated={(card, rating) => {
          void send([{ cardId: card.id, rating }])
          if (card.counts) setCountedIds((ids) => new Set(ids).add(card.id))
        }}
        onRestart={() => {
          setRoundCards(cards)
          setRound((r) => r + 1)
        }}
        onStudyMissed={(missed) => {
          setRoundCards(missed)
          setRound((r) => r + 1)
        }}
      />
    </div>
  )
}

function StudyRound({ deck, cards, mode, isFullDeck, goal, repeats: repeatsNow, allSaved, notSaved, onRated, onRestart, onStudyMissed }: {
  deck: Props["deck"]
  cards: FlashCard[]
  mode: Props["mode"]
  isFullDeck: boolean
  goal: Goal
  /** How many of the cards don't count toward the goal, because they were reviewed before and aren't due. */
  repeats: number
  /** Every rating so far has reached the app. */
  allSaved: boolean
  /** The message to show while some haven't. */
  notSaved: ReactNode
  onRated: (card: FlashCard, rating: Rating) => void
  onRestart: () => void
  onStudyMissed: (missed: FlashCard[]) => void
}) {
  const [queue, setQueue] = useState(() => shuffle(cards))
  // As it was when the round started; cards stop counting as they're reviewed.
  const [repeats] = useState(repeatsNow)
  const [flipped, setFlipped] = useState(false)
  const [missedIds, setMissedIds] = useState<Set<number>>(new Set())
  const [doneIds, setDoneIds] = useState<Set<number>>(new Set())

  const card = queue[0]
  const finished = queue.length === 0
  const knownFirstTry = cards.length - missedIds.size

  // Tell the app how well you knew each card the first time it came up this round.
  // That schedules when the card comes back, and the exam countdown uses it to work out how ready you are.
  const reported = useRef<Set<number>>(new Set())

  const answer = useCallback((rating: Rating) => {
    if (!card) return
    const knew = rating !== "again"
    if (!reported.current.has(card.id)) {
      reported.current.add(card.id)
      onRated(card, rating)
    }
    setFlipped(false)
    if (knew) {
      setDoneIds((ids) => new Set(ids).add(card.id))
      setQueue((q) => q.slice(1))
    } else {
      setMissedIds((ids) => new Set(ids).add(card.id))
      // Put it at the back so it comes up again later in this round.
      setQueue((q) => [...q.slice(1), q[0]])
    }
  }, [card, onRated])

  // Save the score once, when a round through the whole deck ends. Only after the ratings: if the log-in has
  // run out, saving the score opens the log-in page, and ratings that weren't saved would be gone.
  const saved = useRef(false)
  useEffect(() => {
    if (!finished || !allSaved || saved.current || !isFullDeck || mode !== "all") return
    saved.current = true
    router.post(`/sets/${deck.id}/study_sessions`, { total: cards.length, known_first_try: knownFirstTry }, {
      preserveState: true,
      preserveScroll: true,
    })
  }, [finished, allSaved, isFullDeck, mode, deck.id, cards.length, knownFirstTry])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") router.visit(`/sets/${deck.id}`)
      if (finished) return
      if (e.key === " ") { e.preventDefault(); setFlipped((f) => !f) }
      if (!flipped) return
      const picked = CHOICES.find((r) => r.key === e.key)
      if (picked) answer(picked.rating)
      if (e.key === "ArrowLeft") answer("again")
      if (e.key === "ArrowRight") answer("good")
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [answer, flipped, finished, deck.id])

  const progress = Math.round((doneIds.size / cards.length) * 100)
  const missedCards = useMemo(() => cards.filter((c) => missedIds.has(c.id)), [cards, missedIds])

  return (
    <>
      <header className="mx-auto flex w-full max-w-xl items-center gap-4 px-5 pt-6">
        <Link
          href={`/sets/${deck.id}`}
          aria-label="Stop studying"
          title="Stop studying (Esc)"
          className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-900"
        >
          <X className="size-5" />
        </Link>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200">
          <div className="h-full rounded-full bg-stone-900 transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>
        <span className="text-sm tabular-nums text-stone-500">{doneIds.size}/{cards.length}</span>
      </header>

      {notSaved && <div className="mx-auto w-full max-w-xl px-5">{notSaved}</div>}

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 pb-16">
        {finished ? (
          <Summary
            total={cards.length}
            knownFirstTry={knownFirstTry}
            missed={missedCards}
            deckId={deck.id}
            mode={mode}
            goal={goal}
            repeats={repeats}
            onRestart={onRestart}
            onStudyMissed={() => onStudyMissed(missedCards)}
          />
        ) : (
          <div className="animate-fade-up" key={`${card.id}-${queue.length}`}>
            <p className="mb-3 truncate text-sm text-stone-500">
              {deck.title}
              {missedIds.has(card.id) && <span className="ml-2 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-700">Again</span>}
            </p>

            <FlipCard card={card} flipped={flipped} onFlip={() => setFlipped(!flipped)} />

            <div className="mt-6 h-14">
              {flipped ? (
                <div className="grid grid-cols-2 gap-3 animate-fade-up">
                  {CHOICES.map((c) => {
                    const knew = c.rating === "good"
                    const days = card.intervals?.[c.rating]
                    return (
                      <Button
                        key={c.rating}
                        variant={knew ? "primary" : "secondary"}
                        onClick={() => answer(c.rating)}
                        title={`${c.label} (${c.key})`}
                        className="h-14 flex-col !gap-0 px-2"
                      >
                        <span className={knew ? "" : "text-orange-600"}>{c.label}</span>
                        {days !== undefined && (
                          <span className={`text-[11px] font-medium ${knew ? "text-white/70" : "text-stone-400"}`}>
                            {!knew ? "Comes back soon" : missedIds.has(card.id) ? "Got it this time" : `Next in ${intervalLabel(days)}`}
                          </span>
                        )}
                      </Button>
                    )
                  })}
                </div>
              ) : (
                <Button variant="secondary" size="lg" className="w-full" onClick={() => setFlipped(true)}>
                  Show answer
                </Button>
              )}
            </div>
            <p className="mt-4 hidden text-center text-xs text-stone-400 md:block">
              Space to flip · 1 or ← didn't know · 2 or → knew it · Esc to stop
            </p>
          </div>
        )}
      </main>
    </>
  )
}

function Summary({ total, knownFirstTry, missed, deckId, mode, goal, repeats, onRestart, onStudyMissed }: {
  mode: Props["mode"]
  goal: Goal
  repeats: number
  total: number
  knownFirstTry: number
  missed: FlashCard[]
  deckId: number
  onRestart: () => void
  onStudyMissed: () => void
}) {
  const percent = Math.round((knownFirstTry / total) * 100)
  const message =
    mode === "today" ? "Today's plan done!" :
    mode === "due" ? "Reviews done! Cards come back when they're due." :
    percent === 100 ? "Perfect. You know this set." :
    percent >= 70 ? "Nice work. Almost there." :
    percent >= 40 ? "Good start. Go again to lock it in." :
    "Tough one. Another round will help."

  return (
    <div className="animate-fade-up text-center">
      <div className="mx-auto grid size-32 place-items-center rounded-full bg-marker-soft ring-8 ring-marker/40">
        <span className="text-4xl font-bold tracking-tight">{percent}%</span>
      </div>
      <h1 className="mt-6 text-2xl font-bold tracking-tight">{message}</h1>
      <p className="mt-1 text-stone-500">
        You knew {knownFirstTry} of {total} card{total === 1 ? "" : "s"} on the first try.
      </p>

      <GoalStatus goal={goal} />
      {repeats > 0 && (
        <p className="mx-auto mt-3 max-w-sm text-sm text-stone-500">
          {repeats === total ? "These cards" : `${repeats} card${repeats === 1 ? "" : "s"}`} didn't count this time. New cards count, and old ones count again when they're due.
        </p>
      )}

      {missed.length > 0 && (
        <div className="mt-8 text-left">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-400">To review</p>
          <ul className="divide-y divide-stone-100 rounded-2xl bg-white ring-1 ring-stone-200">
            {missed.map((c) => (
              <li key={c.id} className="p-4">
                <p className="text-sm font-semibold">{c.question}</p>
                <p className="mt-1 text-sm whitespace-pre-line text-stone-500">{c.answer}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        {missed.length > 0 && (
          <Button size="lg" onClick={onStudyMissed}>Study the {missed.length} missed</Button>
        )}
        <Button variant={missed.length > 0 ? "secondary" : "primary"} size="lg" onClick={onRestart}>
          <RotateCcw className="size-4" /> Study again
        </Button>
        <Link href={`/sets/${deckId}`} className="inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-100">
          Back to set
        </Link>
      </div>
    </div>
  )
}

/** Today's goal at the end of a round: a celebration once it's reached, otherwise how many are left. */
function GoalStatus({ goal: { done, goal } }: { goal: Goal }) {
  if (done >= goal) {
    return (
      <div className="mx-auto mt-6 flex max-w-sm animate-fade-up items-center gap-3 rounded-2xl bg-emerald-50 p-4 text-left ring-1 ring-emerald-200">
        <CheckCircle2 className="size-7 shrink-0 text-emerald-600" />
        <div>
          <p className="font-bold text-emerald-900">Daily goal reached 🎉</p>
          <p className="text-sm text-emerald-800">{done} cards today. You're done for today. See you tomorrow!</p>
        </div>
      </div>
    )
  }

  const left = goal - done
  return (
    <div className="mx-auto mt-6 max-w-sm rounded-2xl bg-white p-4 text-left ring-1 ring-stone-200">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-semibold">Daily goal</span>
        <span className="tabular-nums text-stone-500">{done}/{goal} cards</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-200">
        <div className="h-full rounded-full bg-stone-900" style={{ width: `${Math.round((done / goal) * 100)}%` }} />
      </div>
      <p className="mt-2 text-sm text-stone-500">{left} more card{left === 1 ? "" : "s"} to reach today's goal.</p>
    </div>
  )
}
