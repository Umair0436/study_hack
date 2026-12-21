require "test_helper"

class GenerateFlashcardsJobTest < ActiveJob::TestCase
  setup { @deck = decks(:biology) }

  # Replaces the AI with a fake that returns `result` (or raises it) for the block.
  def with_fake_ai(result)
    fake = Object.new
    fake.define_singleton_method(:call) { result.is_a?(Exception) ? raise(result) : result }
    FlashcardGenerator.define_singleton_method(:new) { |*| fake }
    yield
  ensure
    FlashcardGenerator.singleton_class.send(:remove_method, :new)
  end

  test "saves the cards and marks the deck ready" do
    @deck.update!(status: "processing")
    with_fake_ai([ { question: "Q1", answer: "A1" }, { question: "Q2", answer: "A2" } ]) do
      GenerateFlashcardsJob.perform_now(@deck)
    end

    assert_equal "ready", @deck.reload.status
    assert_equal %w[Q1 Q2], @deck.cards.map(&:question)
  end

  test "keeps the error message and old cards when the AI fails" do
    with_fake_ai(FlashcardGenerator::Error.new("The free AI limit was reached.")) do
      GenerateFlashcardsJob.perform_now(@deck)
    end

    assert_equal "failed", @deck.reload.status
    assert_equal "The free AI limit was reached.", @deck.error_message
    assert_equal 1, @deck.cards.count
  end

  test "an unexpected crash still marks the deck failed" do
    with_fake_ai(RuntimeError.new("boom")) { GenerateFlashcardsJob.perform_now(@deck) }

    assert_equal "failed", @deck.reload.status
    assert_match "Try again", @deck.error_message
  end

  test "asks the AI for the number of cards set on the deck" do
    @deck.update!(card_count: 7)
    asked = nil
    FlashcardGenerator.define_singleton_method(:new) do |_text, card_count: nil|
      asked = card_count
      Object.new.tap { |f| f.define_singleton_method(:call) { [ { question: "Q", answer: "A" } ] } }
    end
    GenerateFlashcardsJob.perform_now(@deck)
    assert_equal 7, asked
  ensure
    FlashcardGenerator.singleton_class.send(:remove_method, :new)
  end
end
