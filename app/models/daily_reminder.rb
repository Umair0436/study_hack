# Emails each student who has cards due today and hasn't studied yet. Run once a day
# (bin/rails reminders:send, from a cron job). Safe to run twice: nobody gets two in a day.
class DailyReminder
  def self.send_all(today: Date.current)
    sent = 0
    User.where(daily_reminders: true)
        .where("reminder_sent_on IS NULL OR reminder_sent_on < ?", today)
        .where.not(id: StudyDay.where(day: today).select(:user_id))
        .find_each do |user|
      review = DailyReview.new(user, today: today)
      next if review.total.zero?

      UserMailer.daily_review(user, review).deliver_now
      user.update_column(:reminder_sent_on, today)
      sent += 1
    rescue StandardError => e
      Rails.logger.error("[DailyReminder] user #{user.id}: #{e.class}: #{e.message}")
    end
    sent
  end
end
