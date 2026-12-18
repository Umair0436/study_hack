class ApplicationMailer < ActionMailer::Base
  # Set MAIL_FROM to the address your email provider lets you send from.
  default from: ENV.fetch("MAIL_FROM", "StudyHack <no-reply@studyhack.local>")
  layout "mailer"
end
