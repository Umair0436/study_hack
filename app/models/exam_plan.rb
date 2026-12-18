# How ready you are for a deck's exam, and how many cards to study today to be ready in time.
#
# A card counts as "ready" when you knew it the last time Study mode showed it to you.
# The cards you don't know yet are spread over the days left before the exam,
# so missing a day just makes the next days a little bigger instead of breaking anything.
class ExamPlan
  attr_reader :deck, :today

  def initialize(deck, today: Date.current)
    @deck = deck
    @today = today
  end

  def self.for(deck, today: Date.current)
    new(deck, today: today) if deck.exam_on
  end

  # Whole days from today to the exam. 0 means the exam is today; negative means it has passed.
  def days_left
    (deck.exam_on - today).to_i
  end

  def passed?
    days_left.negative?
  end

  def total
    cards.size
  end

  def ready_count
    cards.count(&:known)
  end

  def percent_ready
    total.zero? ? 0 : (ready_count * 100.0 / total).round
  end

  # Cards studied today count toward today's goal.
  def done_today
    [ studied_today.size, goal_today ].min
  end

  # How many cards to study today, so the cards you don't know yet are covered by exam day.
  # Days to study = the days before the exam, plus the exam day itself if it's today.
  def goal_today
    @goal_today ||= begin
      to_cover = pending.size + studied_today.size
      study_days = [ days_left, 1 ].max
      [ (to_cover.to_f / study_days).ceil, total ].min
    end
  end

  def left_today
    [ goal_today - done_today, pending.size ].min
  end

  # The cards to study now: never studied first, then the ones studied longest ago.
  def todays_cards
    pending.sort_by { |c| [ c.last_studied_at ? 1 : 0, c.last_studied_at || Time.at(0), c.position ] }.first(left_today)
  end

  def as_json(*)
    {
      exam_on: deck.exam_on,
      days_left: days_left,
      total: total,
      ready_count: ready_count,
      percent_ready: percent_ready,
      goal_today: goal_today,
      done_today: done_today,
      left_today: left_today
    }
  end

  private

  def cards
    @cards ||= deck.cards.to_a
  end

  def studied_today
    @studied_today ||= cards.select { |c| c.last_studied_at && c.last_studied_at.to_date == today }
  end

  # Cards you still need to learn that you haven't already studied today.
  def pending
    @pending ||= cards.reject { |c| c.known || studied_today.include?(c) }
  end
end
