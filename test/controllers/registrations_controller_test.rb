require "test_helper"

class RegistrationsControllerTest < ActionDispatch::IntegrationTest
  include ActionMailer::TestHelper

  SARA = { name: "Sara", email_address: "Sara@Example.com ", password: "longenough" }.freeze

  test "new" do
    get new_registration_path
    assert_response :success
  end

  test "create emails a code and does not make the account yet" do
    assert_no_difference("User.count") do
      assert_enqueued_email_with SignupMailer, :code, args: ->(args) { args.first.email_address == "sara@example.com" } do
        post registration_path, params: SARA
      end
    end

    assert_redirected_to verify_registration_path
    assert_nil cookies[:session_id].presence
    assert_equal "sara@example.com", PendingSignup.last.email_address
  end

  test "the right code creates the account and signs in" do
    code = sign_up_and_grab_code(SARA.merge(theme: "dark"))

    assert_difference("User.count") do
      assert_enqueued_email_with UserMailer, :welcome, args: ->(args) { args.first.email_address == "sara@example.com" } do
        post verify_registration_path, params: { code: code }
      end
    end

    assert_redirected_to root_path
    assert cookies[:session_id].present?
    user = User.last
    assert_equal "sara@example.com", user.email_address
    assert_equal "dark", user.theme
    assert user.authenticate("longenough")
    assert_equal 0, PendingSignup.count
  end

  test "a wrong code does not create the account" do
    code = sign_up_and_grab_code(SARA)
    wrong = code == "000000" ? "111111" : "000000"

    assert_no_difference("User.count") { post verify_registration_path, params: { code: wrong } }
    assert_redirected_to verify_registration_path
    assert_equal 1, PendingSignup.last.attempts
  end

  test "five wrong codes lock the code, even the right one stops working" do
    code = sign_up_and_grab_code(SARA)
    wrong = code == "000000" ? "111111" : "000000"
    5.times { post verify_registration_path, params: { code: wrong } }

    assert_no_difference("User.count") { post verify_registration_path, params: { code: code } }
  end

  test "a whole class can sign up from one internet address" do
    with_rate_limits do
      assert_difference("User.count", 12) do
        12.times do |n|
          reset!
          code = sign_up_and_grab_code(SARA.merge(email_address: "student#{n}@example.com"))
          post verify_registration_path, params: { code: code }
        end
      end
    end
  end

  test "the same email can't sign up again and again" do
    with_rate_limits do
      5.times { post registration_path, params: SARA }
      assert_redirected_to verify_registration_path
      post registration_path, params: SARA.merge(email_address: "sara@example.com")
      assert_redirected_to new_registration_path
      assert_match "Too many sign-ups", flash[:alert]
    end
  end

  test "asking for new codes and typing codes each have their own limit" do
    with_rate_limits do
      post registration_path, params: SARA
      perform_enqueued_jobs { 3.times { post resend_registration_path } }
      assert_match "We sent a new code", flash[:notice]
      post resend_registration_path
      assert_match "a few codes already", flash[:alert]
      assert_difference("User.count") { post verify_registration_path, params: { code: last_code } }
    end
  end

  test "an expired code does not work" do
    code = sign_up_and_grab_code(SARA)
    travel 16.minutes do
      assert_no_difference("User.count") { post verify_registration_path, params: { code: code } }
    end
  end

  test "resend makes the old code stop working" do
    old_code = sign_up_and_grab_code(SARA)
    perform_enqueued_jobs { post resend_registration_path }
    new_code = last_code
    assert_redirected_to verify_registration_path

    unless old_code == new_code
      assert_no_difference("User.count") { post verify_registration_path, params: { code: old_code } }
    end
    assert_difference("User.count") { post verify_registration_path, params: { code: new_code } }
  end

  test "the verify page needs a sign-up first" do
    get verify_registration_path
    assert_redirected_to new_registration_path
  end

  test "a failed signup sends no email" do
    assert_no_enqueued_emails do
      post registration_path, params: SARA.merge(password: "short")
    end
    assert_redirected_to new_registration_path
  end

  test "create rejects a taken email" do
    assert_no_enqueued_emails do
      post registration_path, params: { name: "Again", email_address: users(:one).email_address, password: "longenough" }
    end
    assert_redirected_to new_registration_path
  end

  private

  def sign_up_and_grab_code(params)
    perform_enqueued_jobs { post registration_path, params: params }
    last_code
  end

  # The code is only in the email, so read it from the last email sent.
  def last_code
    ActionMailer::Base.deliveries.last.text_part.body.to_s[/\b\d{6}\b/]
  end
end
