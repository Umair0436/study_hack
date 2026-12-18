require "test_helper"

class EmailsTest < ActionMailer::TestCase
  test "reset email has a working link" do
    user = users(:one)
    mail = PasswordsMailer.reset(user)
    assert_equal [ user.email_address ], mail.to
    assert_equal "Reset your StudyHack password", mail.subject
    token = mail.text_part.body.to_s[%r{/passwords/([^/\s]+)/edit}, 1]
    assert_equal user, User.find_by_password_reset_token(token)
  end

  test "welcome email greets by first name" do
    user = users(:one)
    user.name = "Sara Khan"
    mail = UserMailer.welcome(user)
    assert_equal [ user.email_address ], mail.to
    assert_equal "Welcome to StudyHack, Sara!", mail.subject
    assert_match "Make your first study set", mail.html_part.body.to_s
  end

  test "sign-up code email shows the code" do
    pending = PendingSignup.new(name: "Sara Khan", email_address: "sara@example.com")
    mail = SignupMailer.code(pending, "042917")
    assert_equal [ "sara@example.com" ], mail.to
    assert_equal "042917 is your StudyHack code", mail.subject
    assert_match "042917", mail.html_part.body.to_s
    assert_match "Hi Sara,", mail.text_part.body.to_s
  end
end
