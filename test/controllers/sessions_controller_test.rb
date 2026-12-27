require "test_helper"

class SessionsControllerTest < ActionDispatch::IntegrationTest
  setup { @user = User.take }

  test "new" do
    get new_session_path
    assert_response :success
  end

  test "create with valid credentials" do
    post session_path, params: { email_address: @user.email_address, password: "password" }

    assert_redirected_to root_path
    assert cookies[:session_id]
  end

  test "create with invalid credentials" do
    post session_path, params: { email_address: @user.email_address, password: "wrong" }

    assert_redirected_to new_session_path
    assert_nil cookies[:session_id]
  end

  test "destroy" do
    sign_in_as(User.take)

    delete session_path

    assert_redirected_to new_session_path
    assert_empty cookies[:session_id]
  end

  test "logged out 2 hours after logging in" do
    post session_path, params: { email_address: @user.email_address, password: "password" }
    get root_path
    assert_response :success

    travel 2.hours + 1.minute do
      get root_path
      assert_redirected_to new_session_path
      assert_equal "You were logged out after 2 hours. Please log in again.", flash[:alert]
    end
  end

  test "still logged in just before 2 hours" do
    post session_path, params: { email_address: @user.email_address, password: "password" }

    travel 1.hour + 59.minutes do
      get root_path
      assert_response :success
    end
  end

  test "logging in again goes back to the page a button was pressed on" do
    deck = decks(:biology)
    post deck_study_sessions_path(deck), params: { total: 1, known_first_try: 1 }, headers: { "Referer" => study_deck_url(deck) }
    assert_redirected_to new_session_path
    post session_path, params: { email_address: users(:one).email_address, password: "password" }
    assert_redirected_to study_deck_url(deck)
  end

  test "logging in again never goes to another site" do
    post generate_deck_path(decks(:biology)), headers: { "Referer" => "https://example.org/sets/1" }
    post session_path, params: { email_address: users(:one).email_address, password: "password" }
    assert_redirected_to root_url
  end
end
