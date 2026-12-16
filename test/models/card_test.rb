require "test_helper"

class CardTest < ActiveSupport::TestCase
  test "needs a question and an answer" do
    card = decks(:biology).cards.build
    assert_not card.valid?
    assert card.errors[:question].any?
    assert card.errors[:answer].any?
  end
end
