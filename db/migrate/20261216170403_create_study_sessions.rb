class CreateStudySessions < ActiveRecord::Migration[8.1]
  def change
    create_table :study_sessions do |t|
      t.references :deck, null: false, foreign_key: { on_delete: :cascade }
      t.integer :total, null: false
      t.integer :known_first_try, null: false
      t.timestamps
    end
  end
end
