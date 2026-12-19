class UserMailer < ApplicationMailer
  # Sent once, right after someone creates an account.
  def welcome(user)
    @user = user
    @first_name = user.name.split.first
    @url = root_url
    mail to: user.email_address, subject: "Welcome to StudyHack, #{@first_name}!"
  end

  # Sent once a day when cards are due, unless the student turned reminders off.
  def daily_review(user, review = DailyReview.new(user))
    @user = user
    @first_name = user.name.split.first
    @review = review
    @url = root_url
    @off_url = reminders_off_url(token: user.generate_token_for(:reminders_off))
    headers["List-Unsubscribe"] = "<#{@off_url}>"
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"
    subject = "#{review.total} card#{"s" unless review.total == 1} to review today"
    subject += " · keep your #{review.streak}-day streak" if review.streak > 1
    mail to: user.email_address, subject: subject
  end
end
