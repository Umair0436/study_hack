# One course file a study plan is made from: a study set the student already has, or a new upload.
class PlanMaterial < ApplicationRecord
  belongs_to :study_plan
  belongs_to :deck, optional: true
  # A new upload waits here until the background job has read it, then only its text is kept.
  has_one_attached :file

  validates :title, presence: true, length: { maximum: 120 }

  # The text of a whole course is big, and pages don't show it.
  scope :without_text, -> { select(column_names - %w[source_text]) }

  # Reads the uploaded file and keeps its text. Slow for long PDFs, so it's done in the background.
  def read_file
    return if source_text.present? || error_message.present? || !file.attached?

    result = extract_text
    update!(source_text: result.text, error_message: result.error)
    file.purge
  end

  private

  # An odd file can break the reader in ways it doesn't expect. The plan carries on without that file.
  def extract_text
    file.blob.open { |io| DocumentTextExtractor.new(io, file.filename.to_s).call }
  rescue StandardError => e
    Rails.logger.error("[PlanMaterial] couldn't read material #{id}: #{e.class}: #{e.message}")
    DocumentTextExtractor::Result.new(error: "We couldn't read this file. It may be damaged or password-protected.")
  end
end
