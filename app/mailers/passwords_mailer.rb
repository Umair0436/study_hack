class PasswordsMailer < ApplicationMailer
  # The link works for 15 minutes, and stops working once the password is changed.
  def reset(user)
    @user = user
    @url = edit_password_url(user.password_reset_token)
    mail to: user.email_address, subject: "Reset your StudyHack password"
  end
end
