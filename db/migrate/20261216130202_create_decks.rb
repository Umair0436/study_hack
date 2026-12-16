class CreateDecks < ActiveRecord::Migration[8.1]
  def change
    create_table :decks do |t|
      t.references :user, null: false, foreign_key: true
      t.string :title, null: false
      t.string :status, null: false, default: "processing"
      t.integer :page_count
      t.text :source_text
      t.string :error_message

      t.timestamps
    end
  end
end
