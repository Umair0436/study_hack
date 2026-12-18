require "test_helper"

class CardTest < ActiveSupport::TestCase
  test "needs a question and an answer" do
    card = decks(:biology).cards.build
    assert_not card.valid?
    assert card.errors[:question].any?
    assert card.errors[:answer].any?
  end
end

class CardSchedulingTest < ActiveSupport::TestCase
  setup do
    @now = Time.zone.local(2027, 3, 1, 12)
    @card = decks(:biology).cards.first
    @card.deck.update_column(:exam_on, nil)
  end

  def rate(rating, days_later: 0)
    @now += days_later.days
    @card.rate!(rating, now: @now)
    @card
  end

  test "a new card isn't due and has no review day" do
    assert @card.new_card?
    assert_not @card.due?
  end

  test "good gaps grow: 1 day, 3 days, then times the ease" do
    assert_equal 1, rate("good").interval_days
    assert_equal Date.new(2027, 3, 2), @card.due_on
    assert_equal 3, rate("good", days_later: 1).interval_days
    assert_equal 8, rate("good", days_later: 3).interval_days # 3 × 2.5, rounded
    assert @card.known
  end

  test "easy pushes it further and raises the ease; hard pulls it in" do
    assert_equal 4, rate("easy").interval_days
    assert_in_delta 2.65, @card.ease
    hard = rate("hard", days_later: 4)
    assert_equal 5, hard.interval_days
    assert_in_delta 2.5, hard.ease
  end

  test "again starts the card over, due today, and lowers the ease" do
    rate("good")
    rate("good", days_later: 1)
    rate("again", days_later: 3)
    assert_equal 0, @card.interval_days
    assert_equal 0, @card.reps
    assert_equal 1, @card.lapses
    assert_equal @now.to_date, @card.due_on
    assert_not @card.known
    assert_in_delta 2.3, @card.ease
    assert_equal 1, rate("good").interval_days
  end

  test "ease never drops below the minimum" do
    10.times { rate("again") }
    assert_in_delta Card::MIN_EASE, @card.ease
  end

  test "a card is never scheduled past the exam" do
    @card.deck.update_column(:exam_on, @now.to_date + 3)
    rate("easy") # would be 4 days
    assert_equal @now.to_date + 2, @card.due_on
  end

  test "preview says how far each rating would push the card" do
    assert_equal({ "again" => 0, "hard" => 1, "good" => 1, "easy" => 4 }, @card.preview_intervals)
  end

  test "an unknown rating is refused" do
    assert_raises(ArgumentError) { @card.rate!("maybe") }
  end
end
