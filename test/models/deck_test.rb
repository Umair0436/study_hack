require "test_helper"

class DeckTest < ActiveSupport::TestCase
  test "uploads left counts only today's decks" do
    user = users(:one)
    assert_equal Deck::DAILY_UPLOAD_LIMIT - user.decks.where(pasted: false, created_at: Time.now.utc.all_day).count,
                 Deck.uploads_left_today(user)

    decks(:biology).update!(created_at: 2.days.ago)
    assert_equal Deck::DAILY_UPLOAD_LIMIT, Deck.uploads_left_today(user)
  end

  test "requires a pdf on create" do
    deck = users(:one).decks.build(title: "No file")
    assert_not deck.valid?
    assert_includes deck.errors[:pdf], "Choose a file to upload."
  end
end
