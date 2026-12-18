class UserMailer < ApplicationMailer
  # Sent once, right after someone creates an account.
  def welcome(user)
    @user = user
    @first_name = user.name.split.first
    @url = root_url
    mail to: user.email_address, subject: "Welcome to StudyHack, #{@first_name}!"
  end
end
