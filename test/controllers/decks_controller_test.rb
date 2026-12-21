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
    assert_redirected_to decks_path
  end

  test "cannot delete someone else's deck" do
    assert_no_difference("Deck.count") { delete deck_path(decks(:other_users)) }
    assert_response :not_found
  end

  test "study sets live at /sets" do
    assert_equal "/sets", decks_path
    assert_equal "/sets/#{decks(:biology).id}", deck_path(decks(:biology))
  end

  test "the study sets page lists only your sets with progress" do
    cards(:first).update!(known: true, last_studied_at: Time.current)
    get decks_path
    assert_response :success
    sets = page_props["sets"]
    assert_equal [ decks(:biology).id ], sets.map { |s| s["id"] }
    set = sets.first
    assert_equal decks(:biology).cards.count, set["card_count"]
    assert_equal 1, set["known_count"]
    assert set["last_studied_at"]
  end

  test "the study sets page needs you to be logged in" do
    sign_out
    get decks_path
    assert_redirected_to new_session_path
  end

  test "old /decks links go to /sets" do
    get "/decks/#{decks(:biology).id}/study"
    assert_redirected_to "/sets/#{decks(:biology).id}/study"
    get "/decks"
    assert_redirected_to "/sets"
  end

  def upload_pages(page_from, page_to)
    path = Rails.root.join("tmp/chapters.pdf")
    File.binwrite(path, SupportPdf.build((1..5).map { |n| [ "Chapter #{n} covers topic #{n} in enough detail to count as real study notes." ] * 3 }))
    post decks_path, params: { pdf: Rack::Test::UploadedFile.new(path, "application/pdf"), page_from:, page_to: }
  ensure
    File.delete(path) if File.exist?(path)
  end

  test "uploading with a page range uses only those pages" do
    assert_difference("Deck.count") { upload_pages("2", "3") }
    deck = Deck.last
    assert_equal [ 2, 3, 5 ], [ deck.page_from, deck.page_to, deck.page_count ]
    assert_includes deck.source_text, "Chapter 2"
    refute_includes deck.source_text, "Chapter 4"
  end

  test "a page range with only a first page goes to the end" do
    upload_pages("4", "")
    deck = Deck.last
    assert_equal [ 4, 5 ], [ deck.page_from, deck.page_to ]
  end

  test "a backwards or bad page range is refused" do
    assert_no_difference("Deck.count") { upload_pages("4", "2") }
    assert_redirected_to root_path
    assert_no_difference("Deck.count") { upload_pages("abc", "2") }
    assert_no_difference("Deck.count") { upload_pages("9", "12") }
  end

  test "uploading with a card count saves it on the set" do
    post decks_path, params: { pdf: fixture_file_upload("biology_notes.pdf", "application/pdf"), card_count: "15" }
    assert_equal 15, Deck.last.card_count
  end

  test "a card count out of range or not a number is refused" do
    [ "0", "51", "abc" ].each do |count|
      assert_no_difference("Deck.count") do
        post decks_path, params: { pdf: fixture_file_upload("biology_notes.pdf", "application/pdf"), card_count: count }
      end
      assert_redirected_to root_path
    end
  end
end
