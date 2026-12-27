# A PDF the student reads in the study room, and the page they're on.
# It's the file of one of their study sets, or an upload that's only for reading: that uses no AI
# and none of their study sets.
class Reading < ApplicationRecord
  # How many PDFs one student can keep only for reading, and how big they can be together,
  # so nobody fills the server for everyone else.
  MAX_UPLOADS = 10
  MAX_BYTES = 500.megabytes
  LAST_PAGE = 100_000

  belongs_to :user
  belongs_to :deck, optional: true
  has_one_attached :upload

  validates :title, presence: true, length: { maximum: 120 }
  validates :last_page, numericality: { only_integer: true, in: 1..LAST_PAGE }
  validates :page_count, numericality: { only_integer: true, in: 1..LAST_PAGE }, allow_nil: true

  scope :uploads, -> { where(deck_id: nil) }

  # The reading for a study set's PDF, made the first time it's opened. A set made from only some pages opens there.
  def self.for_deck(deck)
    create_or_find_by!(deck:) do |reading|
      reading.user_id = deck.user_id
      reading.title = deck.title
      reading.last_page = deck.page_from || 1
      reading.page_count = deck.page_count
    end
  end

  # Why an uploaded file can't be read here, or nil if it's fine.
  def self.problem_with(file)
    return "Choose a PDF to read." unless file.respond_to?(:original_filename)
    return "Only PDFs open here for now. Save it as a PDF first." unless DocumentTextExtractor.extension(file.original_filename) == "pdf"

    # A PDF says so near its start, whatever the file is called.
    start = file.read(1024).to_s
    file.rewind
    "That file isn't a real PDF, or it's damaged." unless start.include?("%PDF-")
  end

  def self.bytes_used
    joins(upload_attachment: :blob).sum("active_storage_blobs.byte_size")
  end

  # Adds a PDF for the student, or finds it if they already have it. Returns the reading, or why it can't be added.
  def self.add(user, file)
    checksum = Digest::MD5.file(file.path).base64digest

    # One at a time for each student, so two uploads at once can't both take the last place.
    user.with_lock do
      mine = user.readings.uploads
      mine.joins(upload_attachment: :blob).find_by(active_storage_blobs: { checksum: }) ||
        no_space_for(file, mine) ||
        mine.create!(title: title_for(file), upload: file)
    end
  end

  def self.no_space_for(file, uploads)
    return "You can keep #{MAX_UPLOADS} PDFs here. Remove one first." if uploads.count >= MAX_UPLOADS

    "Your PDFs can be #{MAX_BYTES / 1.megabyte} MB together, and this one doesn't fit. Remove one, or pick a smaller one." if uploads.bytes_used + file.size > MAX_BYTES
  end

  def self.title_for(file)
    File.basename(file.original_filename, ".*").tr("_", " ").squish.first(120).presence || "Untitled PDF"
  end
  private_class_method :no_space_for, :title_for

  def pdf
    deck ? deck.pdf : upload
  end
end
