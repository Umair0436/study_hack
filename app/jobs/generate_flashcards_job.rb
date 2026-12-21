class GenerateFlashcardsJob < ApplicationJob
  queue_as :default

  def perform(deck)
    cards = FlashcardGenerator.new(deck.source_text, card_count: deck.card_count).call

    Deck.transaction do
      deck.cards.delete_all
      cards.each_with_index { |card, i| deck.cards.create!(question: card[:question], answer: card[:answer], position: i) }
      deck.update!(status: "ready", error_message: nil)
    end
  rescue FlashcardGenerator::Error => e
    deck.update!(status: "failed", error_message: e.message)
  rescue StandardError => e
    Rails.logger.error("[GenerateFlashcardsJob] deck #{deck.id}: #{e.class}: #{e.message}")
    deck.update!(status: "failed", error_message: "Something went wrong making your flashcards. Try again.")
  end
end
