# How ready you are for a deck's exam, and how many cards to study today to be ready in time.
#
# A card counts as "ready" when you knew it the last time Study mode showed it to you.
# The cards you don't know yet are spread over the days left before the exam,
# so missing a day just makes the next days a little bigger instead of breaking anything.
# Cards you already know come back on their spaced-repetition review day (see Card#rate!),
# and those reviews are added to the day's plan.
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

  def done_today
    counted_today.size
  end

  # Today's work: every review that's due, plus today's share of the cards you don't know yet.
  def goal_today
    done_today + left_today
  end

  def left_today
    @left_today ||= reviews_due.size + new_left_today
  end

  # The cards to study now: due reviews first (most overdue first), then cards to learn —
  # never studied first, then the ones studied longest ago.
  def todays_cards
    reviews = reviews_due.sort_by { |c| [ c.due_on, c.position ] }
    learning = to_learn.sort_by { |c| [ c.last_studied_at ? 1 : 0, c.last_studied_at || Time.at(0), c.position ] }
    (reviews + learning.first(new_left_today))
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

  # Cards done today. Extra practice on cards that weren't due is left out, so it can't replace learning new ones.
  def counted_today
    @counted_today ||= cards.select { |c| c.counted_on == today }
  end

  # Cards you don't know yet and haven't done today.
  def to_learn
    @to_learn ||= cards.reject { |c| c.known || counted_today.include?(c) }
  end

  # Cards you knew before whose next review day has come (spaced repetition).
  def reviews_due
    @reviews_due ||= cards.select { |c| c.known && c.due?(today) && !counted_today.include?(c) }
  end

  # The cards you don't know yet are spread over the days left, so missing a day just makes the next days bigger.
  # Days to study = the days before the exam, plus the exam day itself if it's today.
  def new_left_today
    @new_left_today ||= begin
      study_days = [ days_left, 1 ].max
      share = ((to_learn.size + counted_today.size).to_f / study_days).ceil
      [ [ share - counted_today.size, 0 ].max, to_learn.size ].min
    end
  end
end
