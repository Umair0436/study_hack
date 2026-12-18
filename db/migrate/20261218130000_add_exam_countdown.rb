# Exam countdown: a deck can have an exam date, and each card remembers
# whether you knew it the last time you were tested on it.
class AddExamCountdown < ActiveRecord::Migration[8.1]
  def change
    add_column :decks, :exam_on, :date
    add_column :cards, :known, :boolean, default: false, null: false
    add_column :cards, :last_studied_at, :datetime
  end
end
