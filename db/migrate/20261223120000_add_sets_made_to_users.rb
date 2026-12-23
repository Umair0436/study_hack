# How many study sets the AI has made for each student. Deleting a set doesn't lower it,
# so the limit can't be reset by deleting sets.
class AddSetsMadeToUsers < ActiveRecord::Migration[8.1]
  def up
    add_column :users, :sets_made, :integer, default: 0, null: false
    # Sets people already have count too. Pasted sets don't use the AI.
    execute <<~SQL
      UPDATE users SET sets_made =
        (SELECT COUNT(*) FROM decks WHERE decks.user_id = users.id AND decks.pasted = FALSE)
    SQL
  end

  def down
    remove_column :users, :sets_made
  end
end
