# When the AI started making extra cards for a set. Empty when it isn't.
class AddAddingCardsSinceToDecks < ActiveRecord::Migration[8.1]
  def change
    add_column :decks, :adding_cards_since, :datetime
  end
end
