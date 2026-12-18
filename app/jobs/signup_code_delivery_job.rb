# Sends the sign-up code email without writing the code into the log.
class SignupCodeDeliveryJob < ActionMailer::MailDeliveryJob
  self.log_arguments = false
end
