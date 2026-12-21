class ApplicationController < ActionController::Base
  include Authentication
  # Only allow modern browsers supporting webp images, web push, badges, import maps, CSS nesting, and CSS :has.
  allow_browser versions: :modern

  # "Today" (due cards, streaks, the daily goal) follows the student's own clock.
  # The browser puts its time zone in the tz cookie; a logged-in student's account remembers it,
  # so reminder emails use it too.
  around_action :use_student_time_zone

  private

  def use_student_time_zone(&)
    browser_zone = User.known_time_zone(cookies[:tz])
    user = Current.user
    user.update_column(:time_zone, browser_zone) if user && browser_zone && user.time_zone != browser_zone
    Time.use_zone(user&.time_zone || browser_zone || "UTC", &)
  end
end
