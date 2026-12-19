# One row per day a student studied, for streaks; plus daily reminder email settings.
class CreateStudyDaysAndReminders < ActiveRecord::Migration[8.1]
  def change
    create_table :study_days do |t|
      t.references :user, null: false, foreign_key: { on_delete: :cascade }
      t.date :day, null: false
      t.integer :cards_count, null: false, default: 0
      t.timestamps
    end
    add_index :study_days, [ :user_id, :day ], unique: true

    add_column :users, :daily_reminders, :boolean, null: false, default: true
    add_column :users, :reminder_sent_on, :date
  end
end
