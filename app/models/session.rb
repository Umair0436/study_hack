class Session < ApplicationRecord
  # People are logged out this long after they log in.
  TIMEOUT = 2.hours

  belongs_to :user

  def expired?
    created_at < TIMEOUT.ago
  end
end
