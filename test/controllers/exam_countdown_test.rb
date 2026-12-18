require "test_helper"

class ExamCountdownTest < ActionDispatch::IntegrationTest
  setup do
    sign_in_as users(:one)
    @deck = decks(:biology)
  end

  test "sets the exam date" do
    patch deck_path(@deck), params: { exam_on: (Date.current + 7).iso8601 }
    assert_redirected_to deck_path(@deck)
    assert_equal Date.current + 7, @deck.reload.exam_on
  end

  test "a past date is refused" do
    patch deck_path(@deck), params: { exam_on: (Date.current - 1).iso8601 }
    assert_nil @deck.reload.exam_on
  end

  test "clears the exam date" do
    @deck.update!(exam_on: Date.current + 3)
    patch deck_path(@deck), params: { exam_on: "" }
    assert_nil @deck.reload.exam_on
  end

  test "can't set the exam date on someone else's deck" do
    patch deck_path(decks(:other_users)), params: { exam_on: (Date.current + 7).iso8601 }
    assert_response :not_found
  end

  test "the deck page shows the plan" do
    @deck.update!(exam_on: Date.current + 7)
    get deck_path(@deck)
    exam = page_props["exam"]
    assert_equal 7, exam["days_left"]
    assert_equal @deck.cards.count, exam["total"]
  end

  test "reviewing a card remembers whether you knew it" do
    card = cards(:first)
    post review_deck_card_path(@deck, card), params: { knew: true }, as: :json
    assert_response :no_content
    card.reload
    assert card.known
    assert card.last_studied_at

    post review_deck_card_path(@deck, card), params: { knew: false }, as: :json
    assert_not card.reload.known
  end

  test "can't review a card on someone else's deck" do
    other = decks(:other_users).cards.create!(question: "Q", answer: "A")
    post review_deck_card_path(decks(:other_users), other), params: { knew: true }, as: :json
    assert_response :not_found
    assert_not other.reload.known
  end

  test "studying today's cards gives only the planned cards" do
    @deck.update!(exam_on: Date.current + 30)
    get study_deck_path(@deck, today: 1)
    assert_response :success
    assert_equal "today", page_props["mode"]
    assert_equal ExamPlan.for(@deck).left_today, page_props["cards"].size
  end

  test "when today's cards are done, studying today goes back to the deck" do
    @deck.update!(exam_on: Date.current + 3)
    @deck.cards.update_all(known: true, last_studied_at: Time.current)
    get study_deck_path(@deck, today: 1)
    assert_redirected_to deck_path(@deck)
  end

  test "home lists upcoming exams, not past ones" do
    @deck.update!(exam_on: Date.current + 2)
    decks(:biology).dup.tap { |d| d.title = "Old"; d.save!(validate: false); d.update_column(:exam_on, Date.current - 1) }
    get root_path
    titles = page_props["exams"].map { |e| e["title"] }
    assert_equal [ @deck.title ], titles
  end
end
