require "test_helper"

class PlanScheduleTest < ActiveSupport::TestCase
  setup { @today = Date.new(2027, 1, 10) }

  # Steps are given as minutes, or [ minutes, importance ].
  def make_plan(steps, exam_in:, minutes_per_day: 60)
    @plan = StudyPlan.new(user: users(:one), title: "Biology", status: "ready", minutes_per_day:)
    @plan.save!
    @plan.update_column(:exam_on, @today + exam_in)
    @steps = steps.each_with_index.map do |step, i|
      minutes, importance = Array(step)
      @plan.steps.create!(title: "Step #{i + 1}", minutes:, importance: importance || "should", position: i)
    end
  end

  def schedule(today: @today) = PlanSchedule.new(@plan.reload, today:)

  # The step numbers on each day, like [ [ 1, 2 ], [ 3 ] ].
  def numbers(schedule)
    schedule.days.map { |day| day.step_ids.map { |id| @steps.index { |step| step.id == id } + 1 } }
  end

  test "keeps the steps in order and shares them out evenly" do
    make_plan [ 30 ] * 8, exam_in: 5
    assert_equal [ [ 1, 2 ], [ 3, 4 ], [ 5, 6 ], [ 7, 8 ] ], numbers(schedule)
    assert_equal (@today..@today + 3).to_a, schedule.days.map(&:date)
    assert_equal [ 60 ] * 4, schedule.days.map(&:minutes)
  end

  test "keeps the last day free for review when there's room" do
    make_plan [ 30 ] * 4, exam_in: 5
    assert_equal [ [ 1 ], [ 2 ], [ 3 ], [ 4 ] ], numbers(schedule)
    assert_equal @today + 4, schedule.review_from
  end

  test "uses the review day when the steps need it" do
    make_plan [ 30 ] * 10, exam_in: 5
    assert_equal 5, schedule.days.size
    assert_nil schedule.review_from
    assert_empty schedule.left_out
  end

  test "never plans more than the daily time" do
    make_plan [ 25, 30, 10, 20, 15, 30, 25, 10, 30, 20 ], exam_in: 7, minutes_per_day: 45
    assert_empty schedule.left_out
    assert schedule.days.all? { |day| day.minutes <= 45 }
    assert_equal (1..10).to_a, numbers(schedule).flatten
  end

  test "keeps the most important steps when time is short, still in study order" do
    make_plan [ [ 30, "extra" ], [ 30, "must" ], [ 30, "should" ], [ 30, "must" ], [ 30, "should" ] ], exam_in: 1, minutes_per_day: 90
    assert_equal [ [ 2, 3, 4 ] ], numbers(schedule)
    assert_equal [ @steps[0], @steps[4] ], schedule.left_out
    assert_equal 180, schedule.enough_minutes_per_day
    assert_nil schedule.review_from
  end

  test "a small extra step never takes the place of an important one" do
    make_plan [ [ 10, "extra" ], [ 25, "must" ], [ 25, "must" ], [ 25, "must" ] ], exam_in: 1, minutes_per_day: 60
    assert_equal [ [ 2, 3 ] ], numbers(schedule)
    assert_equal [ @steps[0], @steps[3] ], schedule.left_out
  end

  test "says so when no daily time is enough" do
    make_plan [ 30 ] * 20, exam_in: 1
    assert_nil schedule.enough_minutes_per_day
    assert_equal 18, schedule.left_out.size
  end

  test "ticking off today's steps doesn't pull in more work or move the other days" do
    make_plan [ 30 ] * 8, exam_in: 5
    before = numbers(schedule)
    @steps.first(2).each do |step|
      step.update!(done_on: @today)
      assert_equal before, numbers(schedule)
    end
  end

  test "missed steps move to the days that are left" do
    make_plan [ 30 ] * 4, exam_in: 5
    @steps.first.update!(done_on: @today)
    assert_equal [ [ 2, 3 ], [ 4 ] ], numbers(schedule(today: @today + 3))
  end

  test "on exam day there's only today" do
    make_plan [ 30 ] * 3, exam_in: 0
    assert_equal [ [ 1, 2 ] ], numbers(schedule)
    assert_equal 1, schedule.left_out.size
  end

  test "a finished plan has nothing left" do
    make_plan [ 30 ] * 2, exam_in: 5
    @steps.each { |step| step.update!(done_on: @today - 1) }
    assert_equal [ [] ], numbers(schedule)
    assert_empty schedule.left_out
  end

  test "there's no schedule without an exam ahead" do
    make_plan [ 30 ], exam_in: 5
    assert @plan.schedule(today: @today)
    assert_nil @plan.schedule(today: @today + 6)
    @plan.update_column(:exam_on, nil)
    assert_nil @plan.schedule(today: @today)
  end
end
