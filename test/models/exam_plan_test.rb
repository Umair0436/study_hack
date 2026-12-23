require "test_helper"

class ExamPlanTest < ActiveSupport::TestCase
  setup do
    @today = Date.new(2027, 1, 10)
    @deck = decks(:biology)
    @deck.cards.delete_all
    @deck.update_column(:exam_on, @today + 5)
    @cards = 10.times.map { |i| @deck.cards.create!(question: "Q#{i}", answer: "A#{i}", position: i) }
  end

  def plan(today: @today) = ExamPlan.new(@deck.reload, today: today)

  test "no exam date means no plan" do
    @deck.update_column(:exam_on, nil)
    assert_nil ExamPlan.for(@deck)
  end

  test "spreads the cards you don't know over the days left" do
    assert_equal 5, plan.days_left
    assert_equal 0, plan.percent_ready
    assert_equal 2, plan.goal_today   # 10 cards / 5 days
    assert_equal 2, plan.left_today
    assert_equal 2, plan.todays_cards.size
  end

  test "known cards count as ready and aren't planned again" do
    @cards.first(6).each { |c| c.update!(known: true, last_studied_at: @today - 1) }
    assert_equal 60, plan.percent_ready
    assert_equal 6, plan.ready_count
    assert_equal 1, plan.goal_today   # 4 left / 5 days, rounded up
    assert plan.todays_cards.none?(&:known)
  end

  test "studying today counts toward today's goal" do
    travel_to @today.noon do
      @cards.first(2).each { |c| c.rate!("again") }
      assert_equal 2, plan.goal_today
      assert_equal 2, plan.done_today
      assert_equal 0, plan.left_today
      assert_empty plan.todays_cards
    end
  end

  test "missing days makes the remaining days bigger" do
    assert_equal 10, plan(today: @today + 4).goal_today # 1 day left, nothing studied
  end

  test "on exam day you get everything you don't know yet" do
    assert_equal 0, plan(today: @today + 5).days_left
    assert_equal 10, plan(today: @today + 5).goal_today
  end

  test "a passed exam is marked passed" do
    assert plan(today: @today + 6).passed?
  end

  test "cards never studied come first" do
    @cards[0].update!(last_studied_at: @today - 3)
    assert_equal @cards[1], plan.todays_cards.first
  end

  test "known cards due for review are added to today's plan, first" do
    travel_to @today.noon do
      @cards.first(6).each { |c| c.update!(known: true, last_studied_at: @today - 3, due_on: @today - 1) }
      @cards[6].update!(known: true, last_studied_at: @today - 1, due_on: @today + 5)
      assert_equal 7, plan.goal_today # 6 reviews + 3 to learn / 5 days, rounded up
      assert_equal @cards.first(6), plan.todays_cards.first(6)
      assert_equal 7, plan.todays_cards.size
    end
  end

  test "a review done today counts as done" do
    travel_to @today.noon do
      @cards.first(2).each { |c| c.update!(known: true, last_studied_at: @today - 3, due_on: @today) }
      @cards.first.rate!("good")
      assert_equal 1, plan.done_today
      assert_not_includes plan.todays_cards, @cards.first
      assert_includes plan.todays_cards, @cards.second
    end
  end

  test "going over a card again before it's due doesn't do any of today's work" do
    travel_to(@today.noon - 1.day) { @cards.first(2).each { |c| c.rate!("easy") } }
    travel_to @today.noon do
      before = plan.as_json
      @cards.first(2).each { |c| c.rate!("good") }
      assert_equal before, plan.as_json
      assert_equal 0, plan.done_today
    end
  end

  test "exam date can't be set in the past" do
    @deck.exam_on = Date.current - 1
    assert_not @deck.valid?
    assert_includes @deck.errors[:exam_on], "Pick today or a day in the future."
  end

  test "an old exam date doesn't block saving other changes" do
    @deck.update_column(:exam_on, Date.current - 30)
    assert @deck.update(title: "Renamed")
  end
end
