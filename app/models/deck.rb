class Deck < ApplicationRecord
  include MadeByAi

  # Longer than the AI's retries take, with room for other sets that are made first.
  STUCK_AFTER = 10.minutes

  belongs_to :user
  # The uploaded study file. Named `pdf` from when only PDFs worked; it can be any accepted type.
  has_one_attached :pdf
  has_many :cards, dependent: :delete_all
  has_many :study_sessions, dependent: :delete_all
  # Made when its PDF is first opened in the study room.
  has_one :reading, dependent: :delete

  validates :title, presence: true, length: { maximum: 120 }
  validate :pdf_is_acceptable, on: :create, unless: :pasted?
  validate :exam_date_is_sensible, if: :will_save_change_to_exam_on?
  validates :card_count, numericality: { only_integer: true, in: 1..FlashcardGenerator::MAX_CARDS,
                                         message: "Pick between 1 and #{FlashcardGenerator::MAX_CARDS} cards." }, allow_nil: true

  scope :recent, -> { order(created_at: :desc) }

  def exam_plan
    ExamPlan.for(self)
  end

  # Whether the study room can show the file this set was made from.
  def readable_pdf?
    pdf.attached? && DocumentTextExtractor.extension(pdf.filename.to_s) == "pdf"
  end

  # Questions the student already has from this same file, in this set and any other. Newest first.
  def questions_already_made
    ids = [ id ] | sets_from_same_file.ids
    Card.unscoped.where(deck_id: ids).order(id: :desc).limit(FlashcardGenerator::MAX_AVOIDED).pluck(:question)
  end

  # An older set from the same file is still getting its cards, so its questions aren't known yet.
  # Ignores a set that has been stuck for a while.
  def waiting_for_earlier_set?
    sets_from_same_file.where(status: "processing", id: ...id, updated_at: 5.minutes.ago..).exists?
  end

  def generate_cards_later
    update!(status: "processing", error_message: nil)
    GenerateFlashcardsJob.perform_later(self)
  end

  private

  # The student's sets made from this exact file, even if it was renamed or other pages were picked.
  def sets_from_same_file
    return Deck.none unless pdf.attached?

    user.decks.joins(:pdf_blob).where(active_storage_blobs: { checksum: pdf.blob.checksum })
  end

  def exam_date_is_sensible
    return if exam_on.nil?

    if exam_on < Date.current
      errors.add(:exam_on, "Pick today or a day in the future.")
    elsif exam_on > 2.years.from_now.to_date
      errors.add(:exam_on, "Pick a date within the next 2 years.")
    end
  end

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
