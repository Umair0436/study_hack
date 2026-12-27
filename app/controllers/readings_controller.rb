# The study room: a PDF to read, with a focus timer and sounds beside it.
class ReadingsController < InertiaController
  rate_limit to: 20, within: 1.minute, only: :create,
             with: -> { redirect_to readings_path, inertia: { errors: { file: "Slow down a little and try again." } } }

  before_action :set_reading, only: %i[ show update destroy file ]

  # The room with no PDF open yet.
  def index
    render_room
  end

  def show
    @reading.update_columns(opened_at: Time.current)
    render_room(@reading)
  end

  # A PDF only for reading. One they already have here is opened where they left off.
  def create
    file = params[:file]
    added = Reading.problem_with(file) || Reading.add(Current.user, file)
    return redirect_to readings_path, inertia: { errors: { file: added } } if added.is_a?(String)

    redirect_to reading_path(added)
  end

  # Opens the PDF a study set was made from.
  def open_set
    deck = Current.user.decks.find(params[:deck_id])
    return redirect_to deck_path(deck), notice: "Only PDFs open in the study room for now." unless deck.readable_pdf?

    redirect_to reading_path(Reading.for_deck(deck))
  end

  # Remembers the page the student is on.
  def update
    saved = @reading.update(params.permit(:last_page, :page_count))
    head saved ? :no_content : :unprocessable_entity
  end

  # Only for PDFs uploaded here. A study set's PDF goes when the set does.
  def destroy
    raise ActiveRecord::RecordNotFound if @reading.deck_id

    @reading.destroy
    redirect_to readings_path
  end

  # The PDF itself, only for its owner. The reader asks for it in parts, so the first page shows
  # before a long PDF has finished loading. Files are on the server's own disk (config/storage.yml).
  def file
    blob = @reading.pdf.blob
    status, headers, body = Rack::Files.new(nil).serving(request, blob.service.path_for(blob.key))
    headers.each { |name, value| response.headers[name] = value }
    # Tells the reader it can ask for parts. Without it, it waits for the whole file.
    response.headers["Accept-Ranges"] = "bytes"
    response.headers["Content-Type"] = "application/pdf"
    response.headers["Content-Disposition"] = "inline"
    # The browser keeps a copy but asks each time, so it can't be opened after logging out.
    expires_in 0, must_revalidate: true
    self.status = status
    self.response_body = body
  rescue Errno::ENOENT
    head :not_found
  end

  private

  def set_reading
    @reading = Current.user.readings.find(params[:id])
  end

  def render_room(reading = nil)
    uploads = Current.user.readings.uploads
    render inertia: "Room", props: {
      reading: reading && { id: reading.id, title: reading.title, last_page: reading.last_page, bytes: reading.pdf.byte_size },
      files: files,
      uploads_left: [ Reading::MAX_UPLOADS - uploads.count, 0 ].max,
      bytes_used: uploads.bytes_used,
      bytes_limit: Reading::MAX_BYTES
    }
  end

  # Every PDF the student can open: ones they've read, latest first, then study sets they haven't opened here.
  def files
    readings = Current.user.readings.includes(:upload_blob, deck: :pdf_blob).order(Arel.sql("opened_at DESC NULLS LAST"), id: :desc)
    opened = readings.map do |reading|
      { key: "reading-#{reading.id}", href: reading_path(reading), title: reading.title, last_page: reading.last_page,
        page_count: reading.page_count, opened: true, remove_href: (reading_path(reading) unless reading.deck_id),
        checksum: reading.pdf.blob&.checksum }
    end
    unopened = Current.user.decks.recent.where.not(id: readings.filter_map(&:deck_id)).includes(:pdf_blob).select(&:readable_pdf?).map do |deck|
      { key: "deck-#{deck.id}", href: read_deck_path(deck), title: deck.title, last_page: nil,
        page_count: deck.page_count, opened: false, remove_href: nil, checksum: deck.pdf.blob.checksum }
    end

    # Several sets can be made from the same file. It's listed once. An upload is always listed, because it takes
    # up a place and this is where it's removed.
    listed = Set.new
    (opened + unopened).select { |file| listed.add?(file[:checksum] || file[:key]) || file[:remove_href] }.map { |file| file.except(:checksum) }
  end
end
