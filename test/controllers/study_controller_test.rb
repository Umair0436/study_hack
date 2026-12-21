require "test_helper"

class StudyControllerTest < ActionDispatch::IntegrationTest
  setup { sign_in_as users(:one) }

  test "study page shows the deck's cards" do
    get study_deck_path(decks(:biology))
    assert_response :success
  end

  test "study page sends you back to the deck when there are no cards" do
    deck = decks(:biology)
    deck.cards.delete_all
    get study_deck_path(deck)
    assert_redirected_to deck_path(deck)
  end

  test "you can't study someone else's deck" do
    get study_deck_path(decks(:other_users))
    assert_response :not_found
  end

  test "finishing a round saves the score" do
    deck = decks(:biology)
    assert_difference("deck.study_sessions.count") do
      post deck_study_sessions_path(deck), params: { total: 3, known_first_try: 2 }
    end
    assert_redirected_to study_deck_path(deck)
    assert_equal [ 3, 2 ], deck.study_sessions.last.then { [ it.total, it.known_first_try ] }
  end

  test "an impossible score is not saved" do
    deck = decks(:biology)
    assert_no_difference("StudySession.count") do
      post deck_study_sessions_path(deck), params: { total: 2, known_first_try: 5 }
    end
  end

  test "you can't save a score on someone else's deck" do
    assert_no_difference("StudySession.count") do
      post deck_study_sessions_path(decks(:other_users)), params: { total: 1, known_first_try: 1 }
    end
    assert_response :not_found
  end

  test "deleting a deck deletes its scores" do
    deck = decks(:biology)
    deck.study_sessions.create!(total: 1, known_first_try: 1)
    assert_difference("StudySession.count", -1) { deck.destroy }
  end
end

class StudyDueModeTest < ActionDispatch::IntegrationTest
  setup do
    sign_in_as users(:one)
    @deck = decks(:biology)
    @card = cards(:first)
  end

  test "review mode gives cards that are due or new" do
    get study_deck_path(@deck, due: 1)
    assert_equal "due", page_props["mode"]
    assert_equal [ @card.id ], page_props["cards"].map { it["id"] }
    assert_equal({ "again" => 0, "hard" => 1, "good" => 1, "easy" => 4 }, page_props["cards"].first["intervals"])
  end

  test "review mode with nothing due goes back to the deck" do
    @card.rate!("good")
    get study_deck_path(@deck, due: 1)
    assert_redirected_to deck_path(@deck)
  end

  test "the deck page counts cards due for review and new cards" do
    get deck_path(@deck)
    assert_equal [ 0, 1 ], page_props.values_at("due_count", "new_count")
    @card.update!(known: true, last_studied_at: 2.days.ago, due_on: Date.current)
    get deck_path(@deck)
    assert_equal [ 1, 0 ], page_props.values_at("due_count", "new_count")
  end

  test "study mode gets today's goal progress" do
    users(:one).update!(daily_goal: 30)
    StudyDay.record!(users(:one))
    get study_deck_path(decks(:biology))
    assert_equal({ "done_today" => 1, "goal" => 30 }, page_props["daily_goal"])
  end
end
