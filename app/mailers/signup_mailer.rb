class SignupMailer < ApplicationMailer
  self.delivery_job = SignupCodeDeliveryJob

  # The 6-digit code that confirms a new account's email address.
  def code(pending, code)
    @name = pending.name.split.first
    @code = code
    @minutes = PendingSignup::CODE_LIFETIME.in_minutes.to_i
    mail to: pending.email_address, subject: "#{code} is your StudyHack code"
  end
end
