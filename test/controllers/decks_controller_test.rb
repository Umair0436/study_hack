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

  test "a non-pdf is refused" do
    assert_no_difference("Deck.count") { upload("not_a_pdf.txt", "text/plain") }
    assert_redirected_to root_path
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
