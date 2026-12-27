require "test_helper"

class CardsControllerTest < ActionDispatch::IntegrationTest
  setup do
    sign_in_as users(:one)
    @deck = decks(:biology)
    @card = cards(:first)
  end

  # Replaces the AI rewriter with one that returns `result` (or raises it) for the block.
  def with_fake_rewriter(result)
    fake = Object.new
    fake.define_singleton_method(:call) { result.is_a?(Exception) ? raise(result) : result }
    CardRewriter.define_singleton_method(:new) { |*| fake }
    yield
  ensure
    CardRewriter.singleton_class.send(:remove_method, :new)
  end

  test "adds a card at the end" do
    assert_difference("@deck.cards.count") do
      post deck_cards_path(@deck), params: { question: " What is ATP? ", answer: "The cell's energy." }
    end
    assert_redirected_to deck_path(@deck)
    card = @deck.cards.last
    assert_equal "What is ATP?", card.question
    assert_equal 1, card.position
  end

  test "a card needs a question and an answer" do
    assert_no_difference("Card.count") { post deck_cards_path(@deck), params: { question: "", answer: "A" } }
    assert_redirected_to deck_path(@deck)
  end

  test "edits a card" do
    patch deck_card_path(@deck, @card), params: { question: "Where in the cell?", answer: "Chloroplasts" }
    assert_redirected_to deck_path(@deck)
    assert_equal [ "Where in the cell?", "Chloroplasts" ], @card.reload.then { [ it.question, it.answer ] }
  end

  test "an empty edit is refused" do
    patch deck_card_path(@deck, @card), params: { answer: " " }
    assert_equal "In the chloroplasts.", @card.reload.answer
  end

  test "deletes a card" do
    assert_difference("Card.count", -1) { delete deck_card_path(@deck, @card) }
    assert_redirected_to deck_path(@deck)
  end

  test "the AI rewrites a card and its study history starts over" do
    @card.rate!("good")
    with_fake_rewriter({ question: "New Q", answer: "New A" }) do
      post regenerate_deck_card_path(@deck, @card)
    end
    assert_redirected_to deck_path(@deck)
    @card.reload
    assert_equal [ "New Q", "New A" ], [ @card.question, @card.answer ]
    assert @card.new_card?
    assert_nil @card.due_on
    assert_equal 0, @card.reps
  end

  test "when the AI fails the card is kept and the reason is shown" do
    with_fake_rewriter(FlashcardGenerator::Error.new("The AI is busy right now.")) do
      post regenerate_deck_card_path(@deck, @card)
    end
    assert_redirected_to deck_path(@deck)
    assert_equal "The AI is busy right now.", flash[:notice]
    assert_equal "Where does photosynthesis happen?", @card.reload.question
  end

  test "rating a card schedules it" do
    post review_deck_card_path(@deck, @card), params: { rating: "easy" }, as: :json
    assert_response :no_content
    @card.reload
    assert @card.known
    assert_equal Date.current + 4, @card.due_on
  end

  test "reviewing the same card again doesn't add to the daily goal or streak" do
    done = -> { DailyReview.new(users(:one)).then { [ it.done_today, it.streak ] } }
    review = ->(rating) { post review_deck_card_path(@deck, @card), params: { rating: }, as: :json }

    3.times { review.call("good") }
    assert_equal [ 1, 1 ], done.call

    travel_to 1.day.from_now do
      sign_in_as users(:one)
      2.times { review.call("good") }
      assert_equal [ 1, 2 ], done.call, "due today, so it counts once"
    end
    travel_to 2.days.from_now do
      sign_in_as users(:one)
      review.call("good")
      assert_equal 0, done.call.first, "not due yet"
    end
  end

  test "an unknown rating is refused" do
    post review_deck_card_path(@deck, @card), params: { rating: "meh" }, as: :json
    assert_response :unprocessable_entity
    assert @card.reload.new_card?
  end

  test "you can't change someone else's cards" do
    other = decks(:other_users).cards.create!(question: "Q", answer: "A")
    patch deck_card_path(decks(:other_users), other), params: { question: "Mine now" }
    assert_response :not_found
    delete deck_card_path(decks(:other_users), other)
    assert_response :not_found
    post deck_cards_path(decks(:other_users)), params: { question: "Q", answer: "A" }
    assert_response :not_found
    post regenerate_deck_card_path(decks(:other_users), other)
    assert_response :not_found
    assert_equal "Q", other.reload.question
  end

  test "a card from another deck can't be reached through yours" do
    other = decks(:other_users).cards.create!(question: "Q", answer: "A")
    delete deck_card_path(@deck, other)
    assert_response :not_found
  end

  test "imports pasted cards at the end of the set" do
    assert_difference("@deck.cards.count", 2) do
      post import_deck_cards_path(@deck), params: { text: "Atom - Smallest unit\nnot a card\nCell - Unit of life" }
    end
    assert_redirected_to deck_path(@deck)
    assert_equal "Added 2 cards. Skipped 1 line without a question and answer.", flash[:notice]
    assert_equal [ "Atom", "Cell" ], @deck.cards.last(2).map(&:question)
    assert_equal [ 1, 2 ], @deck.cards.last(2).map(&:position)
    assert @deck.cards.last.new_card?
  end

  test "import with no cards adds nothing" do
    assert_no_difference("Card.count") { post import_deck_cards_path(@deck), params: { text: "just some notes" } }
    assert_redirected_to deck_path(@deck)
  end

  test "can't import into someone else's set" do
    sign_in_as users(:two)
    post import_deck_cards_path(@deck), params: { text: "A - B" }
    assert_response :not_found
  end

  test "import skips cards the set already has and repeats in the paste" do
    existing = @card
    text = "#{existing.question.upcase} -  #{existing.answer}\nNew one - Fresh\nnew ONE - fresh"
    assert_difference("@deck.cards.count", 1) { post import_deck_cards_path(@deck), params: { text: } }
    assert_equal "Added 1 card. Skipped 2 already in this set.", flash[:notice]
  end

  test "a rating after the log-in ran out is reported as not saved" do
    travel 2.hours + 1.minute do
      post review_deck_card_path(@deck, @card), params: { rating: "good" }, as: :json
      assert_response :unauthorized
      assert_nil @card.reload.last_studied_at
    end
  end
end
