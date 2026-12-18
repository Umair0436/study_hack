require "test_helper"

class RegistrationsControllerTest < ActionDispatch::IntegrationTest
  test "new" do
    get new_registration_path
    assert_response :success
  end

  test "create signs the new user in" do
    assert_difference("User.count") do
      post registration_path, params: { name: "Sara", email_address: "Sara@Example.com ", password: "longenough" }
    end

    assert_redirected_to root_path
    assert cookies[:session_id]
    assert_equal "sara@example.com", User.last.email_address
  end

  test "create keeps the theme picked in this browser" do
    post registration_path, params: { name: "Sara", email_address: "sara@example.com", password: "longenough", theme: "dark" }
    assert_equal "dark", User.last.theme
  end

  test "create rejects a short password" do
    assert_no_difference("User.count") do
      post registration_path, params: { name: "Sara", email_address: "sara@example.com", password: "short" }
    end

    assert_redirected_to new_registration_path
  end

  test "create rejects a taken email" do
    assert_no_difference("User.count") do
      post registration_path, params: { name: "Again", email_address: users(:one).email_address, password: "longenough" }
    end

    assert_redirected_to new_registration_path
  end
end
