require "test_helper"

class TimeZoneTest < ActionDispatch::IntegrationTest
  setup { sign_in_as users(:one) }

  test "remembers the browser's time zone on the account" do
    cookies[:tz] = "Asia/Karachi"
    get root_path
    assert_equal "Asia/Karachi", users(:one).reload.time_zone
  end

  test "ignores a time zone it doesn't know" do
    cookies[:tz] = "Mars/Olympus"
    get root_path
    assert_equal "UTC", users(:one).reload.time_zone
  end

  test "a card studied at 1 AM local time counts for the student's day, not the server's" do
    users(:one).update!(time_zone: "Asia/Karachi") # UTC+5
    card = cards(:first)
    # 20:00 UTC on Dec 21 is 01:00 on Dec 22 in Karachi.
    travel_to Time.utc(2026, 12, 21, 20, 0) do
      sign_in_as users(:one) # logins expire, so log in at the travelled-to time
      post review_deck_card_path(card.deck, card), params: { rating: "good" }, as: :json
      assert_response :no_content
    end
    assert_equal [ Date.new(2026, 12, 22) ], users(:one).study_days.pluck(:day)
  end
end
