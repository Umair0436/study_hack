require "test_helper"

class DailyReviewTest < ActiveSupport::TestCase
  setup do
    @user = users(:one)
    @deck = decks(:biology)
    @card = cards(:first)
  end

  test "counts cards due for review in sets without an exam" do
    @card.update!(known: true, last_studied_at: 3.days.ago, due_on: Date.current)
    review = DailyReview.new(@user)
    assert_equal 1, review.total
    assert_equal "due", review.items.first.mode
  end

  test "new cards in a set without an exam don't count" do
    assert_equal 0, DailyReview.new(@user).total
  end

  test "sets with an exam use today's plan" do
    @deck.update!(exam_on: Date.current + 5)
    item = DailyReview.new(@user).items.first
    assert_equal "today", item.mode
    assert_equal 1, item.count
  end

  test "streak counts days in a row, ending today or yesterday" do
    today = Date.current
    [ 1, 2, 3, 5 ].each { |n| @user.study_days.create!(day: today - n, cards_count: 1) }
    assert_equal 3, StudyDay.streak_for(@user, today: today)

    StudyDay.record!(@user, today: today)
    assert_equal 4, StudyDay.streak_for(@user, today: today)
    assert_equal 0, StudyDay.streak_for(@user, today: today + 2)
  end

  test "recording the same day twice adds to the count" do
    2.times { StudyDay.record!(@user) }
    StudyDay.record!(@user, cards: 0)
    assert_equal 2, @user.study_days.find_by(day: Date.current).cards_count
  end

  test "daily goal is reached once enough cards are rated today" do
    @user.update!(daily_goal: 10)
    @user.study_days.create!(day: Date.current, cards_count: 9)
    review = DailyReview.new(@user)
    assert_equal 9, review.as_json[:done_today]
    assert_not review.goal_reached?

    StudyDay.record!(@user)
    assert DailyReview.new(@user).goal_reached?
  end
end
