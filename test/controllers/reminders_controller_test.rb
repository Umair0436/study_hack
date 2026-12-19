require "test_helper"

class RemindersControllerTest < ActionDispatch::IntegrationTest
  setup { @user = users(:one) }

  test "opening the link asks first and changes nothing" do
    get reminders_off_path(token: @user.generate_token_for(:reminders_off))
    assert_response :success
    assert @user.reload.daily_reminders
  end

  test "posting the token turns reminders off without logging in" do
    post reminders_off_path(token: @user.generate_token_for(:reminders_off))
    assert_response :no_content
    assert_not @user.reload.daily_reminders
  end

  test "a bad token does nothing" do
    post reminders_off_path(token: "nope")
    assert_response :not_found
  end

  test "account setting turns reminders on and off" do
    sign_in_as @user
    patch reminders_account_path, params: { daily_reminders: false }, as: :json
    assert_response :no_content
    assert_not @user.reload.daily_reminders
    patch reminders_account_path, params: { daily_reminders: true }, as: :json
    assert @user.reload.daily_reminders
  end

  test "rating a card records a study day" do
    sign_in_as @user
    card = cards(:first)
    assert_difference -> { @user.study_days.count }, 1 do
      post review_deck_card_path(card.deck, card), params: { rating: "good" }
    end
  end
end
