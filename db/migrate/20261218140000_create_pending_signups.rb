# Sign-ups wait here until the student types the code we emailed them.
# Only then is the real user created.
class CreatePendingSignups < ActiveRecord::Migration[8.1]
  def change
    create_table :pending_signups do |t|
      t.string :email_address, null: false
      t.string :name, null: false
      t.string :password_digest, null: false
      t.string :theme, default: "system", null: false
      t.string :code_digest, null: false
      t.integer :attempts, default: 0, null: false
      t.datetime :expires_at, null: false
      t.timestamps
    end
    add_index :pending_signups, :email_address, unique: true
  end
end
