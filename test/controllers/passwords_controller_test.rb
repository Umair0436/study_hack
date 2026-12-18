require "test_helper"

class PasswordsControllerTest < ActionDispatch::IntegrationTest
  include ActionMailer::TestHelper

  setup { @user = users(:one) }

  test "shows the forgot password page" do
    get new_password_path
    assert_response :success
  end

  test "sends a reset email to a known address" do
    assert_enqueued_email_with PasswordsMailer, :reset, args: [ @user ] do
      post passwords_path, params: { email_address: " ONE@example.com " }
    end
    assert_redirected_to new_session_path
  end

  test "an unknown address gets the same answer and no email" do
    assert_no_enqueued_emails do
      post passwords_path, params: { email_address: "nobody@example.com" }
    end
    assert_redirected_to new_session_path
  end

  test "the reset link opens the new password page" do
    get edit_password_path(@user.password_reset_token)
    assert_response :success
  end

  test "a bad link sends you back to ask again" do
    get edit_password_path("not-a-real-token")
    assert_redirected_to new_password_path
  end

  test "sets a new password and logs out everywhere" do
    old_session = @user.sessions.create!
    patch password_path(@user.password_reset_token), params: { password: "brand-new-pass", password_confirmation: "brand-new-pass" }
    assert_redirected_to new_session_path
    assert @user.reload.authenticate("brand-new-pass")
    assert_not Session.exists?(old_session.id)
  end

  test "the link stops working once the password is changed" do
    token = @user.password_reset_token
    patch password_path(token), params: { password: "brand-new-pass", password_confirmation: "brand-new-pass" }
    patch password_path(token), params: { password: "another-pass-1", password_confirmation: "another-pass-1" }
    assert_redirected_to new_password_path
    assert @user.reload.authenticate("brand-new-pass")
  end

  test "the passwords must match" do
    patch password_path(@user.password_reset_token), params: { password: "brand-new-pass", password_confirmation: "different" }
    assert @user.reload.authenticate("password")
  end

  test "a short password is refused" do
    patch password_path(@user.password_reset_token), params: { password: "short", password_confirmation: "short" }
    assert @user.reload.authenticate("password")
  end
end
