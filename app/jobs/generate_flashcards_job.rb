class GenerateFlashcardsJob < ApplicationJob
  queue_as :default

  def perform(deck)
    return self.class.set(wait: 3.seconds).perform_later(deck) if deck.waiting_for_earlier_set?

    # Uploading the same file again should give new questions.
    cards = FlashcardGenerator.new(deck.source_text, card_count: deck.card_count, avoid: deck.questions_already_made).call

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
