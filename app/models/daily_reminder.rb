# Emails each student who has cards due today and hasn't studied yet. Run once a day
# (bin/rails reminders:send, from a cron job). Safe to run twice: nobody gets two in a day.
# "Today" is each student's own date, in their time zone.
class DailyReminder
  def self.send_all
    sent = 0
    User.where(daily_reminders: true).find_each do |user|
      Time.use_zone(user.time_zone) do
        today = Date.current
        next if user.reminder_sent_on && user.reminder_sent_on >= today
        next if user.study_days.exists?(day: today)

        review = DailyReview.new(user, today: today)
        next if review.total.zero?

        UserMailer.daily_review(user, review).deliver_now
        user.update_column(:reminder_sent_on, today)
        sent += 1
      end
    rescue StandardError => e
      Rails.logger.error("[DailyReminder] user #{user.id}: #{e.class}: #{e.message}")
    end
    sent
  end
end
