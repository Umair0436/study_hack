# What the student picked in a lesson's tasks, and the study set where they become cards.
class SaveLessonQuizzes < ActiveRecord::Migration[8.1]
  def change
    # What was picked on each screen, like [ 2, null, [ 1, 0, 2 ] ]. Null means nothing to answer, or not answered yet.
    add_column :plan_lessons, :answers, :jsonb, null: false, default: []
    # Made with the first answer. Deleting the set doesn't delete the plan, or the other way around.
    add_reference :study_plans, :deck, foreign_key: { on_delete: :nullify }
  end
end
