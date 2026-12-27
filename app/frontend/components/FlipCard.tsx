export type Rating = "again" | "hard" | "good" | "easy"

export type FlashCard = {
  id: number
  question: string
  answer: string
  known?: boolean
  /** When the card is next due for review (spaced repetition). Null until first studied. */
  due_on?: string | null
  /** Never studied yet. */
  new?: boolean
  /** Reviewing it now counts toward the daily goal and streak. Repeats before it's due don't. */
  counts?: boolean
  /** Days until the card would come back for each rating. */
  intervals?: Record<Rating, number>
}

/** A flashcard that flips over in 3D: question on the front, answer on the back. */
export function FlipCard({ card, flipped, onFlip }: { card: FlashCard; flipped: boolean; onFlip: () => void }) {
  return (
    <button
      onClick={onFlip}
      className={`flip-card mx-auto block h-52 w-full max-w-xl rounded-2xl text-left outline-none focus-visible:ring-4 focus-visible:ring-marker md:h-56 ${flipped ? "is-flipped" : ""}`}
      aria-label={flipped ? "Show question" : "Show answer"}
    >
      <div className="flip-card-inner">
        <div className="flip-card-face flex flex-col overflow-auto rounded-2xl bg-white p-6 ring-1 ring-stone-200">
          <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">Question</span>
          <p className="my-auto text-lg font-semibold leading-snug whitespace-pre-line text-stone-900">{card.question}</p>
          <span className="text-xs text-stone-400">Tap to reveal</span>
        </div>
        <div className="flip-card-face flip-card-back flex flex-col overflow-auto rounded-2xl bg-marker p-6 text-stone-900">
          <span className="text-xs font-semibold uppercase tracking-wider text-stone-600">Answer</span>
          <p className="my-auto text-base leading-relaxed whitespace-pre-line">{card.answer}</p>
          <span className="text-xs text-stone-600">Tap to flip back</span>
        </div>
      </div>
    </button>
  )
}
