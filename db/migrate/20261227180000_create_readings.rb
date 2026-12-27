# The PDFs a student reads in the study room, and the page they're on in each.
class CreateReadings < ActiveRecord::Migration[8.1]
  def change
    create_table :readings do |t|
      t.references :user, null: false, foreign_key: { on_delete: :cascade }
      # Set when it's the file of one of the student's study sets. Otherwise it's an upload only for reading.
      t.references :deck, foreign_key: { on_delete: :cascade }, index: { unique: true }
      t.string :title, null: false
      t.integer :last_page, null: false, default: 1
      # Known once the PDF has been opened in the browser.
      t.integer :page_count
      t.datetime :opened_at
      t.timestamps
    end
  end
end
