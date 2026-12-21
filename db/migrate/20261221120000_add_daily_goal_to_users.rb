# How many cards a student wants to review each day. Reaching it shows "Done for today".
class AddDailyGoalToUsers < ActiveRecord::Migration[8.1]
  def change
    add_column :users, :daily_goal, :integer, default: 20, null: false
  end
end
