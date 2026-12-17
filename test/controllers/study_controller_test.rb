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
