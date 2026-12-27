# The lesson inside a study plan step. Made once, the first time the student opens it, then kept.
class CreatePlanLessons < ActiveRecord::Migration[8.1]
  def change
    create_table :plan_lessons do |t|
      t.references :plan_step, null: false, foreign_key: { on_delete: :cascade }, index: { unique: true }
      t.string :status, null: false, default: "processing"
      t.string :error_message
      # { screens: [], outcomes: [], sources: [] }, see LessonScreens.
      t.jsonb :content, null: false, default: {}
      # The day it was asked for, on the student's clock, for the daily limit.
      t.date :started_on, null: false
      t.timestamps
    end
  end
end
