require "test_helper"

class AccountsControllerTest < ActionDispatch::IntegrationTest
  setup { sign_in_as users(:one) }

  test "shows the account page" do
    get account_path
    assert_response :success
  end

  test "changes your name" do
    patch account_path, params: { name: "  New Name  " }
    assert_redirected_to account_path
    assert_equal "New Name", users(:one).reload.name
  end

  test "a blank name is refused" do
    patch account_path, params: { name: "" }
    assert_redirected_to account_path
    assert_not_equal "", users(:one).reload.name
  end

  test "can't change the email or password here" do
    patch account_path, params: { name: "Ok", email_address: "hacker@example.com", password: "newpassword123" }
    user = users(:one).reload
    assert_not_equal "hacker@example.com", user.email_address
  end

  test "the account page gets the theme and today's uploads" do
    get account_path
    props = page_props
    assert_equal "system", props["theme"]
    assert_equal Deck::DAILY_UPLOAD_LIMIT, props["upload_limit"]
    assert_equal Deck.uploads_left_today(users(:one)), props["uploads_left"]
  end

  # Password

  test "changes the password with the right current password" do
    other = users(:one).sessions.create!
    patch password_account_path, params: { current_password: "password", password: "brand-new-pass", password_confirmation: "brand-new-pass" }
    assert_redirected_to account_path
    assert users(:one).reload.authenticate("brand-new-pass")
    assert_not Session.exists?(other.id), "other devices are logged out"
    assert Session.exists?(Current.session.id), "this device stays logged in"
  end

  test "a wrong current password doesn't change the password" do
    patch password_account_path, params: { current_password: "wrong", password: "brand-new-pass", password_confirmation: "brand-new-pass" }
    assert_redirected_to account_path
    assert users(:one).reload.authenticate("password")
    get account_path
    assert_equal "That password isn't right.", page_props.dig("errors", "current_password")
  end

  test "the new passwords must match" do
    patch password_account_path, params: { current_password: "password", password: "brand-new-pass", password_confirmation: "different-pass" }
    assert users(:one).reload.authenticate("password")
  end

  test "a short new password is refused" do
    patch password_account_path, params: { current_password: "password", password: "short", password_confirmation: "short" }
    assert users(:one).reload.authenticate("password")
  end

  test "a blank new password is refused" do
    patch password_account_path, params: { current_password: "password", password: "", password_confirmation: "" }
    assert users(:one).reload.authenticate("password")
  end

  # Email

  test "changes the email with the right password" do
    patch email_account_path, params: { email_address: " New@Example.com ", current_password: "password" }
    assert_redirected_to account_path
    assert_equal "new@example.com", users(:one).reload.email_address
  end

  test "changing the email needs the right password" do
    patch email_account_path, params: { email_address: "new@example.com", current_password: "wrong" }
    assert_equal "one@example.com", users(:one).reload.email_address
  end

  test "can't take someone else's email" do
    patch email_account_path, params: { email_address: users(:two).email_address, current_password: "password" }
    assert_equal "one@example.com", users(:one).reload.email_address
  end

  # Theme

  test "saves the theme to the account" do
    patch theme_account_path, params: { theme: "dark" }, as: :json
    assert_response :no_content
    assert_equal "dark", users(:one).reload.theme
  end

  test "an unknown theme is refused" do
    patch theme_account_path, params: { theme: "purple" }, as: :json
    assert_response :unprocessable_entity
    assert_equal "system", users(:one).reload.theme
  end

  test "the saved theme is put on the page" do
    users(:one).update!(theme: "dark")
    get account_path
    assert_match 'data-theme="dark"', response.body
  end

  # Delete

  test "deletes the account and its decks with the right password" do
    user = users(:one)
    deck_ids = user.decks.pluck(:id)
    delete account_path, params: { current_password: "password" }
    assert_redirected_to new_session_path
    assert_not User.exists?(user.id)
    assert_empty Deck.where(id: deck_ids)
    assert_empty Session.where(user_id: user.id)
    get account_path
    assert_redirected_to new_session_path
  end

  test "a wrong password doesn't delete the account" do
    delete account_path, params: { current_password: "wrong" }
    assert_redirected_to account_path
    assert User.exists?(users(:one).id)
  end

  test "needs you to be logged in" do
    sign_out
    get account_path
    assert_redirected_to new_session_path
  end

  test "changes the daily goal to one of the choices" do
    patch goal_account_path, params: { daily_goal: 30 }, as: :json
    assert_response :no_content
    assert_equal 30, users(:one).reload.daily_goal

    patch goal_account_path, params: { daily_goal: 7 }, as: :json
    assert_response :unprocessable_entity
    assert_equal 30, users(:one).reload.daily_goal
  end
end
