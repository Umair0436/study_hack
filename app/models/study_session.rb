# One finished run through a deck in Study mode.
# `known_first_try` counts the cards the student knew the first time they saw them.
class StudySession < ApplicationRecord
  belongs_to :deck

  validates :total, numericality: { only_integer: true, greater_than: 0 }
  validates :known_first_try, numericality: { only_integer: true, greater_than_or_equal_to: 0 }
  validate :known_not_more_than_total

  def percent
    (known_first_try * 100.0 / total).round
  end

  private

  def known_not_more_than_total
    errors.add(:known_first_try, "can't be more than the number of cards") if known_first_try.to_i > total.to_i
  end
end
