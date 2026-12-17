class Deck < ApplicationRecord
  STATUSES = %w[processing ready failed].freeze
  DAILY_UPLOAD_LIMIT = 5

  belongs_to :user
  # The uploaded study file. Named `pdf` from when only PDFs worked; it can be any accepted type.
  has_one_attached :pdf
  has_many :cards, dependent: :delete_all
  has_many :study_sessions, dependent: :delete_all

  validates :title, presence: true, length: { maximum: 120 }
  validates :status, inclusion: { in: STATUSES }
  validate :pdf_is_acceptable, on: :create

  scope :recent, -> { order(created_at: :desc) }

  def self.uploads_left_today(user)
    [ DAILY_UPLOAD_LIMIT - user.decks.where(created_at: Time.current.all_day).count, 0 ].max
  end

  def generate_cards_later
    update!(status: "processing", error_message: nil)
    GenerateFlashcardsJob.perform_later(self)
  end

  private

  def pdf_is_acceptable
    unless pdf.attached?
      errors.add(:pdf, "Choose a file to upload.")
      return
    end

    if (message = DocumentTextExtractor.type_error(pdf.filename.to_s))
      errors.add(:pdf, message)
    end
  end
end
