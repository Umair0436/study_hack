# The student's own time zone (from their browser), so "today", streaks and the daily goal
# change at their midnight, not the server's.
class AddTimeZoneToUsers < ActiveRecord::Migration[8.1]
  def change
    add_column :users, :time_zone, :string, default: "UTC", null: false
  end
end
