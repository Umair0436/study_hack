require "test_helper"

class GenerateFlashcardsJobTest < ActiveJob::TestCase
  setup { @deck = decks(:biology).tap { |deck| deck.update!(status: "processing") } }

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
    FlashcardGenerator.define_singleton_method(:new) do |_text, card_count: nil, **|
      asked = card_count
      Object.new.tap { |f| f.define_singleton_method(:call) { [ { question: "Q", answer: "A" } ] } }
    end
    GenerateFlashcardsJob.perform_now(@deck)
    assert_equal 7, asked
  ensure
    FlashcardGenerator.singleton_class.send(:remove_method, :new)
  end

  test "tries again later while an older set from the same file is being made" do
    older, newer = Array.new(2) do
      users(:one).decks.create!(title: "Notes", status: "processing", pdf: { io: file_fixture("biology_notes.pdf").open, filename: "a.pdf" })
    end
    assert_enqueued_with(job: GenerateFlashcardsJob, args: [ newer ]) { GenerateFlashcardsJob.perform_now(newer) }
    assert_equal "processing", newer.reload.status

    with_fake_ai([ { question: "Q1", answer: "A1" } ]) { GenerateFlashcardsJob.perform_now(older) }
    assert_no_enqueued_jobs { with_fake_ai([ { question: "Q2", answer: "A2" } ]) { GenerateFlashcardsJob.perform_now(newer) } }
    assert_equal "ready", newer.reload.status
  end

  test "tells the AI which questions the student already has from the file" do
    avoided = nil
    FlashcardGenerator.define_singleton_method(:new) do |_text, avoid: [], **|
      avoided = avoid
      Object.new.tap { |f| f.define_singleton_method(:call) { [ { question: "Q", answer: "A" } ] } }
    end
    GenerateFlashcardsJob.perform_now(@deck)
    assert_equal [ "Where does photosynthesis happen?" ], avoided
  ensure
    FlashcardGenerator.singleton_class.send(:remove_method, :new)
  end

  test "a job that ends late doesn't replace cards that are ready" do
    late = Deck.find(@deck.id)
    with_fake_ai([ { question: "Q1", answer: "A1" } ]) { GenerateFlashcardsJob.perform_now(@deck) }
    with_fake_ai([ { question: "Late", answer: "A" } ]) { GenerateFlashcardsJob.perform_now(late) }
    assert_equal %w[Q1], @deck.reload.cards.map(&:question)

    with_fake_ai(FlashcardGenerator::Error.new("Busy.")) { GenerateFlashcardsJob.perform_now(late.tap { |deck| deck.status = "processing" }) }
    assert_equal "ready", @deck.reload.status
  end

  test "does nothing when the set was deleted in the meantime" do
    late = Deck.find(@deck.id)
    @deck.destroy
    assert_nothing_raised { with_fake_ai([ { question: "Q", answer: "A" } ]) { GenerateFlashcardsJob.perform_now(late) } }
  end
end
