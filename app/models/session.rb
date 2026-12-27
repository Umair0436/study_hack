class Session < ApplicationRecord
  # People are logged out when they haven't used the app for this long.
  TIMEOUT = 2.hours
  # Using the app is written down at most this often, so a page with many requests doesn't save it each time.
  NOTED_EVERY = 1.minute

  belongs_to :user

  def expired?
    updated_at < TIMEOUT.ago
  end

  def used
    touch if updated_at < NOTED_EVERY.ago
  end
end
