# A sign-up that is waiting for its email to be confirmed with a 6-digit code.
# The code itself is never stored, only a hash of it.
class PendingSignup < ApplicationRecord
  CODE_LIFETIME = 15.minutes
  MAX_ATTEMPTS = 5

  scope :expired, -> { where(expires_at: ..Time.current) }

  # Saves (or replaces) the pending sign-up for this user's email and returns [pending, code].
  def self.start_for(user)
    expired.delete_all
    pending = find_or_initialize_by(email_address: user.email_address)
    pending.assign_attributes(name: user.name, password_digest: user.password_digest, theme: user.theme)
    code = pending.new_code!
    [ pending, code ]
  end

  # Makes a fresh code, resets the attempts and the timer, and returns the code to email.
  def new_code!
    code = format("%06d", SecureRandom.random_number(1_000_000))
    update!(code_digest: BCrypt::Password.create(code), attempts: 0, expires_at: CODE_LIFETIME.from_now)
    code
  end

  def expired?
    expires_at <= Time.current
  end

  def too_many_attempts?
    attempts >= MAX_ATTEMPTS
  end

  # True when the code matches. A wrong code counts as an attempt.
  def verify(code)
    code = code.to_s.gsub(/\D/, "")
    return true if code.length == 6 && BCrypt::Password.new(code_digest).is_password?(code)

    increment!(:attempts)
    false
  end

  def build_user
    User.new(name: name, email_address: email_address, password_digest: password_digest, theme: theme)
  end
end
