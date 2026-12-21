# A study set made from pasted cards instead of an uploaded file. It doesn't use up an upload.
class AddPastedToDecks < ActiveRecord::Migration[8.1]
  def change
    add_column :decks, :pasted, :boolean, default: false, null: false
  end
end
