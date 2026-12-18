# Spaced repetition: each card remembers when it's next due and how fast its gaps grow.
class AddSpacedRepetitionToCards < ActiveRecord::Migration[8.1]
  def up
    change_table :cards, bulk: true do |t|
      t.float :ease, null: false, default: 2.5
      t.integer :interval_days, null: false, default: 0
      t.integer :reps, null: false, default: 0
      t.integer :lapses, null: false, default: 0
      t.date :due_on
    end

    # Cards studied before this keep their place: known ones are due the day after, missed ones right away.
    execute <<~SQL
      UPDATE cards
      SET reps = CASE WHEN known THEN 1 ELSE 0 END,
          interval_days = CASE WHEN known THEN 1 ELSE 0 END,
          due_on = CAST(last_studied_at AS date) + CASE WHEN known THEN 1 ELSE 0 END
      WHERE last_studied_at IS NOT NULL
    SQL
  end

  def down
    change_table :cards, bulk: true do |t|
      t.remove :ease, :interval_days, :reps, :lapses, :due_on
    end
  end
end
