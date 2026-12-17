require "test_helper"

class DecksControllerTest < ActionDispatch::IntegrationTest
  include ActiveJob::TestHelper
  setup { sign_in_as users(:one) }

  def upload(name, type = "application/pdf")
    post decks_path, params: { pdf: fixture_file_upload(name, type) }
  end

  test "uploading a pdf creates a deck with its text" do
    assert_difference("Deck.count") { upload("biology_notes.pdf") }

    deck = Deck.last
    assert_redirected_to deck_path(deck)
    assert_equal "biology notes", deck.title
    assert_equal 2, deck.page_count
    assert_includes deck.source_text, "Calvin cycle"
    assert deck.pdf.attached?
    assert_equal "processing", deck.status
    assert_enqueued_with(job: GenerateFlashcardsJob, args: [ deck ])
  end

  test "uploading a Word file creates a deck" do
    path = Rails.root.join("tmp/lecture_notes.docx")
    File.binwrite(path, SupportOffice.docx([ "Enzymes speed up chemical reactions in living cells by lowering activation energy." ] * 4))
    assert_difference("Deck.count") do
      post decks_path, params: { pdf: Rack::Test::UploadedFile.new(path, "application/vnd.openxmlformats-officedocument.wordprocessingml.document") }
    end
    deck = Deck.last
    assert_equal "lecture notes", deck.title
    assert_includes deck.source_text, "Enzymes"
  ensure
    File.delete(path) if path && File.exist?(path)
  end

  test "an unsupported file type is refused" do
    path = Rails.root.join("tmp/photo.jpg")
    File.binwrite(path, "not really a photo")
    assert_no_difference("Deck.count") { post decks_path, params: { pdf: Rack::Test::UploadedFile.new(path, "image/jpeg") } }
    assert_redirected_to root_path
  ensure
    File.delete(path) if path && File.exist?(path)
  end

  test "a text file is accepted" do
    assert_difference("Deck.count") { upload("not_a_pdf.txt", "text/plain") }
  end

  test "a text file with too little text is refused" do
    path = Rails.root.join("tmp/tiny.txt")
    File.write(path, "Too short.")
    assert_no_difference("Deck.count") { post decks_path, params: { pdf: Rack::Test::UploadedFile.new(path, "text/plain") } }
    assert_redirected_to root_path
  ensure
    File.delete(path) if path && File.exist?(path)
  end

  test "a pdf with no text is refused" do
    assert_no_difference("Deck.count") { upload("empty.pdf") }
    assert_redirected_to root_path
  end

  test "the daily limit is enforced" do
    (Deck::DAILY_UPLOAD_LIMIT - 1).times { |i| users(:one).decks.create!(title: "d#{i}", status: "ready", pdf: file_fixture("biology_notes.pdf").open.then { |f| { io: f, filename: "x.pdf", content_type: "application/pdf" } }) }
    assert_equal 0, Deck.uploads_left_today(users(:one))

    assert_no_difference("Deck.count") { upload("biology_notes.pdf") }
    assert_redirected_to root_path
  end

  test "shows your own deck" do
    get deck_path(decks(:biology))
    assert_response :success
  end

  test "cannot see someone else's deck" do
    get deck_path(decks(:other_users))
    assert_response :not_found
  end

  test "generate starts making cards again" do
    assert_enqueued_with(job: GenerateFlashcardsJob) { post generate_deck_path(decks(:biology)) }
    assert_redirected_to deck_path(decks(:biology))
    assert_equal "processing", decks(:biology).reload.status
  end

  test "cannot generate for someone else's deck" do
    post generate_deck_path(decks(:other_users))
    assert_response :not_found
  end

  test "delete your deck" do
    assert_difference("Deck.count", -1) { delete deck_path(decks(:biology)) }
    assert_redirected_to root_path
  end

  test "cannot delete someone else's deck" do
    assert_no_difference("Deck.count") { delete deck_path(decks(:other_users)) }
    assert_response :not_found
  end
end
