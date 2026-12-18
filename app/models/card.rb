# A flashcard. It also remembers when to show it again (spaced repetition, a simple SM-2):
# every time you rate a card, the gap before it comes back grows — fast for easy cards, slowly for hard ones.
class Card < ApplicationRecord
  RATINGS = %w[again hard good easy].freeze
  MIN_EASE = 1.3
  MAX_INTERVAL_DAYS = 365

  belongs_to :deck

  validates :question, :answer, presence: true, length: { maximum: 2_000 }

  default_scope { order(:position) }

  # Never studied yet.
  def new_card?
    last_studied_at.nil?
  end

  # Studied before and its next review day has come.
  def due?(today = Date.current)
    !new_card? && due_on.present? && due_on <= today
  end

  # Records how well you knew the card and works out when to show it next.
  # Again means you forgot it: it comes back today and starts over.
  def rate!(rating, now: Time.current)
    rating = rating.to_s
    raise ArgumentError, "unknown rating #{rating.inspect}" unless RATINGS.include?(rating)

    today = now.to_date
    # The gap is worked out from the card as it was before this rating.
    self.interval_days = next_interval(rating)
    if rating == "again"
      self.lapses += 1
      self.reps = 0
      self.ease = [ ease - 0.2, MIN_EASE ].max
    else
      self.ease = [ ease + { "hard" => -0.15, "good" => 0, "easy" => 0.15 }[rating], MIN_EASE ].max
      self.reps += 1
    end
    self.known = rating != "again"
    self.last_studied_at = now
    self.due_on = cap_to_exam(today + interval_days, today)
    save!
  end

  # Days until the card would come back for each rating, so the buttons can say "3 days".
  def preview_intervals
    RATINGS.index_with { |rating| next_interval(rating) }
  end

  private

  def next_interval(rating)
    days =
      case rating
      when "again" then 0
      when "hard" then reps.zero? ? 1 : [ (interval_days * 1.2).round, interval_days + 1 ].max
      when "good" then reps.zero? ? 1 : (reps == 1 ? 3 : (interval_days * ease).round)
      when "easy" then reps.zero? ? 4 : [ (interval_days * ease * 1.3).round, 4 ].max
      end
    [ days, MAX_INTERVAL_DAYS ].min
  end

  # With an exam coming up, a card is never pushed past it: you get one last look the day before.
  def cap_to_exam(due, today)
    exam = deck.exam_on
    return due if exam.nil? || exam <= today || due < exam

    [ exam - 1, today + 1 ].max
  end
end
