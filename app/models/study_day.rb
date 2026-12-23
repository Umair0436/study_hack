# A day the student reviewed at least one card that counts (see Card#counts?). Consecutive days make a streak.
class StudyDay < ApplicationRecord
  belongs_to :user

  # Counts one more card studied today. Safe to call many times at once.
  def self.record!(user, today: Date.current)
    now = Time.current
    upsert({ user_id: user.id, day: today, cards_count: 1, created_at: now, updated_at: now },
           unique_by: %i[user_id day],
           on_duplicate: Arel.sql("cards_count = study_days.cards_count + 1, updated_at = excluded.updated_at"))
  end

  # Days in a row the student studied, ending today — or yesterday, so the streak
  # isn't shown as lost before today is over.
  def self.streak_for(user, today: Date.current)
    days = user.study_days.where(day: ..today).order(day: :desc).limit(400).pluck(:day)
    expected = days.first == today ? today : today - 1
    days.take_while { |day| (day == expected).tap { expected -= 1 } }.size
  end
end
