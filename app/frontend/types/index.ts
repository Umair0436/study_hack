export type FlashData = {
  notice?: string
  alert?: string
}

export type User = {
  id: number
  name: string
  email_address: string
  theme: "light" | "dark" | "system"
}

export type DeckSummary = {
  id: number
  title: string
  status: "processing" | "ready" | "failed"
  card_count: number
  page_count: number | null
  created_at: string
  /** Days until this deck's exam, or null when no exam date is set. */
  exam_days_left: number | null
}

export type SharedProps = {
  current_user: User | null
  /** Recent study sets (up to 50) for the sidebar. */
  decks: DeckSummary[]
  /** How many study sets you have in total. */
  deck_count: number
  flash: FlashData
}
