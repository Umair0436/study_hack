class Deck < ApplicationRecord
  STATUSES = %w[processing ready failed].freeze
  DAILY_UPLOAD_LIMIT = 10

  belongs_to :user
  has_one_attached :pdf
  has_many :cards, dependent: :delete_all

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
      errors.add(:pdf, "Choose a PDF to upload.")
      return
    end

    if pdf.blob.content_type != "application/pdf"
      errors.add(:pdf, "Only PDF files work for now.")
    end
  end
end
