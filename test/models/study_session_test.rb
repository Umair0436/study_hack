require "test_helper"

class StudySessionTest < ActiveSupport::TestCase
  test "percent of cards known on the first try" do
    assert_equal 67, StudySession.new(total: 3, known_first_try: 2).percent
  end

  test "can't know more cards than the deck has" do
    session = StudySession.new(deck: decks(:biology), total: 2, known_first_try: 3)
    assert_not session.valid?
  end

  test "needs at least one card" do
    assert_not StudySession.new(deck: decks(:biology), total: 0, known_first_try: 0).valid?
  end
end
