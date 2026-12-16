export type FlashData = {
  notice?: string
  alert?: string
}

export type User = {
  id: number
  name: string
  email_address: string
}

export type DeckSummary = {
  id: number
  title: string
  status: "processing" | "ready" | "failed"
  card_count: number
  page_count: number | null
  created_at: string
}

export type SharedProps = {
  current_user: User | null
  decks: DeckSummary[]
  flash: FlashData
}
