# How many flashcards the person asked for. Empty means the app's default.
class AddCardCountToDecks < ActiveRecord::Migration[8.1]
  def change
    add_column :decks, :card_count, :integer
  end
end
