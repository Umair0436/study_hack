require "test_helper"

class ReadingsControllerTest < ActionDispatch::IntegrationTest
  include ActiveJob::TestHelper
  setup do
    @user = users(:one)
    sign_in_as @user
  end

  def add(name = "biology_notes.pdf", type = "application/pdf")
    post readings_path, params: { file: fixture_file_upload(name, type) }
  end

  def add_file(name, content)
    path = Rails.root.join("tmp/#{SecureRandom.hex(4)}-#{name}")
    File.binwrite(path, content)
    post readings_path, params: { file: Rack::Test::UploadedFile.new(path, "application/pdf", original_filename: name) }
  ensure
    File.delete(path)
  end

  def set_with(name, type = "application/pdf", **attributes)
    @user.decks.create!(title: "From a file", pdf: fixture_file_upload(name, type), status: "ready", **attributes)
  end

  def readings_of_someone_else
    users(:two).readings.create!(title: "Theirs", upload: fixture_file_upload("biology_notes.pdf", "application/pdf"))
  end

  test "a pdf added for reading opens, and uses no study set and no AI" do
    assert_no_difference([ "Deck.count", -> { @user.reload.sets_left } ]) do
      assert_no_enqueued_jobs(only: GenerateFlashcardsJob) { assert_difference("Reading.count") { add } }
    end

    reading = Reading.last
    assert_redirected_to reading_path(reading)
    follow_redirect!
    assert_response :success
    assert_equal({ "id" => reading.id, "title" => "biology notes", "last_page" => 1, "bytes" => reading.pdf.byte_size }, page_props["reading"])
  end

  test "a scanned pdf without text can be read" do
    assert_difference("Reading.count") { add("empty.pdf") }
  end

  test "only real pdfs are taken" do
    { [ "notes.pptx", "PK slides" ] => "Only PDFs open here", [ "fake.pdf", "just some words" ] => "isn't a real PDF", [ "none.pdf", "" ] => "isn't a real PDF" }.each do |(name, content), message|
      assert_no_difference("Reading.count") { add_file(name, content) }
      follow_redirect!
      assert_match message, page_props["errors"]["file"]
    end

    post readings_path
    follow_redirect!
    assert_match "Choose a PDF", page_props["errors"]["file"]
  end

  test "a student can keep 10 pdfs, not counting the ones from study sets" do
    Reading.for_deck(set_with("long.pdf"))
    Reading::MAX_UPLOADS.times { |i| @user.readings.create!(title: "PDF #{i}", upload: fixture_file_upload("biology_notes.pdf", "application/pdf")) }

    assert_no_difference("Reading.count") { add("empty.pdf") }
    follow_redirect!
    assert_match "You can keep 10 PDFs", page_props["errors"]["file"]
    assert_equal 0, page_props["uploads_left"]
    assert_equal 10, page_props["files"].count { |file| file["remove_href"] }, "every PDF that takes up a place can be removed"
  end

  test "a student's pdfs can be 500 MB together, not counting the ones from study sets or other students" do
    add
    first = Reading.last
    small = file_fixture("empty.pdf").size
    [ set_with("long.pdf").pdf, readings_of_someone_else.upload ].each { |file| file.blob.update_columns(byte_size: 2.gigabytes) }

    first.upload.blob.update_columns(byte_size: Reading::MAX_BYTES - small + 1)
    assert_no_difference([ "Reading.count", "ActiveStorage::Blob.count" ]) { add("empty.pdf") }
    follow_redirect!
    assert_match "500 MB together", page_props["errors"]["file"]
    assert_equal Reading::MAX_BYTES - small + 1, page_props["bytes_used"]
    assert_equal Reading::MAX_BYTES, page_props["bytes_limit"]

    first.upload.blob.update_columns(byte_size: Reading::MAX_BYTES - small)
    assert_difference("Reading.count") { add("empty.pdf") }
  end

  test "adding a pdf again opens the one they have, where they left off" do
    add
    reading = Reading.last
    reading.update!(last_page: 2)

    assert_no_difference([ "Reading.count", "ActiveStorage::Blob.count" ]) { add }
    assert_redirected_to reading_path(reading)
    assert_equal 2, reading.reload.last_page

    sign_in_as users(:two)
    assert_difference("Reading.count") { add }
    assert_equal users(:two), Reading.last.user
  end

  test "a pdf added here stays in the list when a study set from the same file was opened later" do
    add
    upload = Reading.last
    travel(1.minute) { get reading_path(Reading.for_deck(set_with("biology_notes.pdf"))) }
    get readings_path

    assert_equal [ nil, reading_path(upload) ], page_props["files"].pluck("remove_href")
  end

  test "the page is saved through a whole round of 4 focus sessions and their breaks" do
    add
    start = Time.current
    [ 25, 30, 55, 60, 85, 90, 115, 130 ].each_with_index do |minutes, i|
      travel_to(start + minutes.minutes) { patch reading_path(Reading.last), params: { last_page: i + 2 }, as: :json }
      assert_response :no_content
    end
    assert_equal 9, Reading.last.last_page
  end

  test "the pdf of a study set opens at the pages the set was made from, and once only makes one reading" do
    deck = set_with("long.pdf", page_from: 2, page_to: 3, page_count: 3)
    assert_difference("Reading.count", 1) { 2.times { get read_deck_path(deck) } }
    assert_redirected_to reading_path(deck.reload.reading)
    follow_redirect!
    assert_equal 2, page_props["reading"]["last_page"]

    get file_reading_path(deck.reading)
    assert_equal deck.pdf.download, response.body.b
  end

  test "a study set without a pdf has nothing to read" do
    deck = set_with("not_a_pdf.txt", "text/plain")
    [ deck, decks(:biology) ].each do |other|
      assert_no_difference("Reading.count") { get read_deck_path(other) }
      assert_redirected_to deck_path(other)
    end
    get deck_path(deck)
    assert_equal false, page_props["deck"]["readable_pdf"]
  end

  test "the file can be asked for in parts" do
    add
    reading = Reading.last
    whole = reading.pdf.download

    get file_reading_path(reading)
    assert_response :success
    assert_equal "application/pdf", response.media_type
    assert_equal "bytes", response.headers["Accept-Ranges"]
    assert_equal whole.bytesize.to_s, response.headers["Content-Length"]
    assert_equal whole, response.body.b
    assert_match "no-store", response.headers["Cache-Control"], "it can't be opened from the browser's copy after logging out"

    get file_reading_path(reading), headers: { "Range" => "bytes=10-29" }
    assert_response :partial_content
    assert_equal whole.byteslice(10, 20), response.body.b
    assert_equal "bytes 10-29/#{whole.bytesize}", response.headers["Content-Range"]
  end

  test "a file missing from the disk is not found" do
    add
    reading = Reading.last
    reading.pdf.blob.service.delete(reading.pdf.key)
    get file_reading_path(reading)
    assert_response :not_found
  end

  test "the page is remembered" do
    add
    reading = Reading.last
    patch reading_path(reading), params: { last_page: 7, page_count: 12 }, as: :json
    assert_response :no_content
    assert_equal [ 7, 12 ], reading.reload.values_at(:last_page, :page_count)

    [ 0, -3, "x", 1_000_000 ].each do |page|
      patch reading_path(reading), params: { last_page: page }, as: :json
      assert_response :unprocessable_entity
    end
    patch reading_path(reading), params: { user_id: users(:two).id, title: "Hacked" }, as: :json
    assert_equal [ @user.id, "biology notes" ], reading.reload.values_at(:user_id, :title)
    assert_equal 7, reading.last_page
  end

  test "the list has the latest first, then study sets not opened yet, and each file once" do
    unopened = set_with("long.pdf", page_count: 3)
    2.times { set_with("biology_notes.pdf") }
    add("empty.pdf")
    add("biology_notes.pdf")
    get reading_path(Reading.order(:id).first)
    get readings_path

    assert_nil page_props["reading"]
    files = page_props["files"]
    assert_equal [ "empty", "biology notes", "From a file" ], files.pluck("title")
    assert_equal [ true, true, false ], files.pluck("opened")
    assert_equal read_deck_path(unopened), files.last["href"]
    assert_nil files.last["remove_href"]
    assert files.none? { |file| file.key?("checksum") }
  end

  test "removing a pdf removes its file, but a study set's pdf can't be removed here" do
    add
    reading = Reading.last
    key = reading.pdf.key
    perform_enqueued_jobs { assert_difference("Reading.count", -1) { delete reading_path(reading) } }
    assert_redirected_to readings_path
    assert_not ActiveStorage::Blob.service.exist?(key)

    from_set = Reading.for_deck(set_with("long.pdf"))
    assert_no_difference("Reading.count") { delete reading_path(from_set) }
    assert_response :not_found
  end

  test "deleting a study set or an account takes its readings along" do
    deck = set_with("long.pdf")
    Reading.for_deck(deck)
    assert_difference("Reading.count", -1) { delete deck_path(deck) }

    Reading.for_deck(set_with("long.pdf"))
    add
    assert_difference("Reading.count", -2) { @user.reload.destroy! }
  end

  test "nobody can see or change someone else's pdfs" do
    add
    reading = Reading.last
    deck = set_with("long.pdf")
    sign_in_as users(:two)

    [ -> { get reading_path(reading) }, -> { get file_reading_path(reading) }, -> { delete reading_path(reading) },
      -> { patch reading_path(reading), params: { last_page: 2 }, as: :json }, -> { get read_deck_path(deck) } ].each do |attempt|
      attempt.call
      assert_response :not_found
    end
    get readings_path
    assert_empty page_props["files"]
    assert_equal 1, reading.reload.last_page
  end

  test "logged out, the reader gets an error it can explain and a page visit gets the log-in page" do
    add
    reading = Reading.last
    sign_out

    get file_reading_path(reading), headers: { "Accept" => "application/json" }
    assert_response :unauthorized
    get reading_path(reading)
    assert_redirected_to new_session_path
  end
end
