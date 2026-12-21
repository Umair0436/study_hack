# Lets a study set be made from only part of a file, e.g. pages 10 to 25 for an exam.
class AddPageRangeToDecks < ActiveRecord::Migration[8.1]
  def change
    add_column :decks, :page_from, :integer
    add_column :decks, :page_to, :integer
  end
end
