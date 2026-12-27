# Spreads a study plan's steps over the days left before the exam.
#
# It's worked out again every time from the steps that aren't done, starting today. So a missed day
# isn't lost: its steps move to the days that are left.
#
# Every day gets as little work as possible while still finishing in time, and never more than the
# student said they have. When that isn't enough for everything, the most important steps are kept
# and the rest become "if you have time".
class PlanSchedule
  Day = Struct.new(:date, :step_ids, :minutes)
  # From this many days, the last one is kept free for going over everything, if the steps still fit.
  DAYS_FOR_REVIEW = 3

  attr_reader :plan, :today

  def initialize(plan, today: Date.current)
    @plan = plan
    @today = today
  end

  # The days that have something to do, today first. Steps done today stay on today's list.
  def days
    @days ||= planned.each_with_index.filter_map do |steps, i|
      steps = done_today + steps if i.zero?
      Day.new(today + i, steps.map(&:id), steps.sum(&:minutes)) if steps.any? || i.zero?
    end
  end

  # Steps there's no time for.
  def left_out
    @left_out ||= to_do - planned.flatten
  end

  # The shortest daily time from the list that fits every step, or nil if even the longest doesn't.
  def enough_minutes_per_day
    StudyPlan::DAILY_MINUTES.find { |minutes| pack(to_do, minutes, days_to_study) }
  end

  # The first day with nothing new left to learn, if there is one before the exam.
  def review_from
    first_free = today + planned.size
    first_free if left_out.empty? && first_free < plan.exam_on
  end

  def as_json(*)
    {
      days: days.map(&:to_h),
      left_out: left_out.map(&:id),
      enough_minutes_per_day: (enough_minutes_per_day if left_out.any?),
      review_from:
    }
  end

  private

  def to_do
    @to_do ||= plan.steps.reject(&:done?)
  end

  def done_today
    @done_today ||= plan.steps.select { |step| step.done_on == today }
  end

  # The days before the exam, counting today. On exam day itself there's only today.
  def days_to_study
    [ (plan.exam_on - today).to_i, 1 ].max
  end

  # A list of steps for each day, today first.
  def planned
    @planned ||= spread_evenly || most_important
  end

  # Tries short days first, so the work is shared out and not all piled on the first days.
  def spread_evenly
    shortest = [ *to_do, *done_today ].map(&:minutes).max.to_i
    spans = days_to_study >= DAYS_FOR_REVIEW ? [ days_to_study - 1, days_to_study ] : [ days_to_study ]

    spans.each do |span|
      shortest.step(plan.minutes_per_day, 5) do |minutes|
        packed = pack(to_do, minutes, span)
        return packed if packed
      end
    end
    nil
  end

  # Adds steps one at a time, most important first, and keeps each one that still fits.
  # Less important steps only get a place once every more important one has its own.
  def most_important
    kept = []
    PlanStep::IMPORTANCE.each do |importance|
      group = to_do.select { |step| step.importance == importance }
      group.each { |step| kept << step if pack(in_order(kept + [ step ]), plan.minutes_per_day, days_to_study) }
      break if (group - kept).any?
    end
    pack(in_order(kept), plan.minutes_per_day, days_to_study)
  end

  def in_order(steps)
    steps.sort_by(&:position)
  end

  # Fills one day after another, in order. Returns nil when the steps need more than `span` days.
  # What was already done today uses up part of today.
  def pack(steps, minutes_per_day, span)
    packed = [ [] ]
    used = done_today.sum(&:minutes)
    steps.each do |step|
      if used + step.minutes > minutes_per_day
        packed << []
        used = 0
        return nil if packed.size > span || step.minutes > minutes_per_day
      end
      packed.last << step
      used += step.minutes
    end
    packed
  end
end
