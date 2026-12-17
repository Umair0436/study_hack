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

  test "needs you to be logged in" do
    sign_out
    get account_path
    assert_redirected_to new_session_path
  end
end
