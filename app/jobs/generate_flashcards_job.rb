class GenerateFlashcardsJob < ApplicationJob
  queue_as :default

  # The student deleted the set.
  discard_on ActiveJob::DeserializationError, ActiveRecord::RecordNotFound

  def perform(deck)
    return if deck.ready?
    return self.class.set(wait: 3.seconds).perform_later(deck) if deck.waiting_for_earlier_set?

    # Uploading the same file again should give new questions.
    cards = FlashcardGenerator.new(deck.source_text, card_count: deck.card_count, avoid: deck.questions_already_made).call

    deck.unless_ready do
      deck.cards.delete_all
      cards.each_with_index { |card, i| deck.cards.create!(question: card[:question], answer: card[:answer], position: i) }
      deck.update!(status: "ready", error_message: nil)
    end
  rescue FlashcardGenerator::Error => e
    deck.fail_with(e.message)
  rescue StandardError => e
    Rails.logger.error("[GenerateFlashcardsJob] deck #{deck.id}: #{e.class}: #{e.message}")
    deck.fail_with("Something went wrong making your flashcards. Try again.")
  end
end
