# The last day a card counted toward the streak, daily goal and exam plan,
# so going over the same card again doesn't count twice.
class AddCountedOnToCards < ActiveRecord::Migration[8.1]
  def up
    add_column :cards, :counted_on, :date
    # Until now every review counted, so the last one did.
    execute "UPDATE cards SET counted_on = CAST(last_studied_at AS date) WHERE last_studied_at IS NOT NULL"
  end

  def down
    remove_column :cards, :counted_on
  end
end
