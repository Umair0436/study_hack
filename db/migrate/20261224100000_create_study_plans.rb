# A step-by-step plan for a whole course: the files it's made from, and the steps to study in order.
class CreateStudyPlans < ActiveRecord::Migration[8.1]
  def change
    create_table :study_plans do |t|
      # One plan per student at a time.
      t.references :user, null: false, foreign_key: { on_delete: :cascade }, index: { unique: true }
      t.string :title, null: false
      t.string :status, null: false, default: "processing"
      t.string :error_message
      t.date :exam_on
      t.integer :minutes_per_day, null: false, default: 60
      t.timestamps
    end

    create_table :plan_materials do |t|
      t.references :study_plan, null: false, foreign_key: { on_delete: :cascade }
      # Set when the material is one of the student's study sets, so its steps can link to the cards.
      t.references :deck, foreign_key: { on_delete: :nullify }
      t.string :title, null: false
      t.text :source_text
      t.string :error_message
      t.integer :position, null: false, default: 0
      t.timestamps
    end

    create_table :plan_steps do |t|
      t.references :study_plan, null: false, foreign_key: { on_delete: :cascade }
      t.references :plan_material, foreign_key: { on_delete: :nullify }
      t.string :title, null: false
      t.text :details, null: false, default: ""
      t.integer :minutes, null: false
      t.string :importance, null: false, default: "should"
      t.integer :position, null: false, default: 0
      t.date :done_on
      t.timestamps
    end

    # Like sets_made: deleting a plan doesn't lower it.
    add_column :users, :plans_made, :integer, null: false, default: 0
  end
end
