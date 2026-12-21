require "test_helper"

class DailyReminderTest < ActiveSupport::TestCase
  include ActionMailer::TestHelper

  setup do
    cards(:first).update!(known: true, last_studied_at: 3.days.ago, due_on: Date.current)
  end

  test "emails students with cards due, once a day" do
    assert_emails(1) { assert_equal 1, DailyReminder.send_all }
    assert_emails(0) { DailyReminder.send_all }
    assert_equal Date.current, users(:one).reload.reminder_sent_on
  end

  test "skips students who turned reminders off" do
    users(:one).update!(daily_reminders: false)
    assert_emails(0) { DailyReminder.send_all }
  end

  test "skips students who already studied today" do
    StudyDay.record!(users(:one))
    assert_emails(0) { DailyReminder.send_all }
  end

  test "uses each student's own date" do
    users(:one).update!(time_zone: "Asia/Karachi")
    # 20:00 UTC Dec 21 is already Dec 22 in Karachi, and they studied "yesterday" there.
    travel_to Time.utc(2026, 12, 21, 20, 0) do
      cards(:first).update!(due_on: Date.new(2026, 12, 22))
      users(:one).study_days.create!(day: Date.new(2026, 12, 21), cards_count: 3)
      assert_emails(1) { DailyReminder.send_all }
      assert_equal Date.new(2026, 12, 22), users(:one).reload.reminder_sent_on
    end
  end
end
