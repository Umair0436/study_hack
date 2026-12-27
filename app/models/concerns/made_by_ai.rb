# Something the AI makes in the background: it's being made ("processing"), ready, or failed.
# Including classes set STUCK_AFTER: one still being made after that long was cut off, for example by a restart.
module MadeByAi
  extend ActiveSupport::Concern

  STATUSES = %w[processing ready failed].freeze

  included do
    validates :status, inclusion: { in: STATUSES }
  end

  STATUSES.each { |name| define_method(:"#{name}?") { status == name } }

  # Saves what a job made, unless it's ready already: a job the page gave up on can still end after
  # "Try again" has worked. Starts from what's in the database, and locked, so two jobs can't both save.
  def unless_ready
    reload.with_lock { yield unless ready? }
  end

  def fail_with(message)
    unless_ready { update!(status: "failed", error_message: message) }
  end

  def fail_if_stuck
    fail_with("This took too long. Try again.") if processing? && updated_at < self.class::STUCK_AFTER.ago
  end
end
