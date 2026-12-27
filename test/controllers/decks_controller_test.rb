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

  test "a student can make only 3 sets" do
    assert_difference("Deck.count", 3) { 4.times { upload("biology_notes.pdf") } }
    assert_redirected_to root_path
    follow_redirect!
    assert_match "You've made all 3 of your study sets", page_props["errors"]["pdf"].first
    assert_equal 0, page_props["sets_left"]
    assert_equal User::SET_LIMIT, users(:two).sets_left, "other students keep their own sets"
  end

  test "deleting sets doesn't give them back" do
    3.times { upload("biology_notes.pdf") }
    users(:one).decks.destroy_all
    assert_no_difference("Deck.count") { upload("biology_notes.pdf") }
  end

  test "a file that can't be used doesn't use up a set" do
    upload("empty.pdf")
    assert_equal User::SET_LIMIT, users(:one).reload.sets_left
  end

  def upload_many(*names, **params)
    files = names.map { |name| fixture_file_upload(name, name.end_with?(".pdf") ? "application/pdf" : "text/plain") }
    post decks_path, params: { pdf: files, **params }
  end

  test "uploading several files makes a study set from each" do
    assert_enqueued_jobs(3, only: GenerateFlashcardsJob) do
      assert_difference("Deck.count", 3) { upload_many("biology_notes.pdf", "long.pdf", "not_a_pdf.txt", card_count: "7") }
    end

    assert_redirected_to decks_path
    made = Deck.order(:id).last(3)
    assert_equal [ "biology notes", "long", "not a pdf" ], made.map(&:title)
    assert_equal [ 7, 7, 7 ], made.map(&:card_count)
    assert_includes made.first.source_text, "Calvin cycle"
    refute_includes made.last.source_text, "Calvin cycle"
    assert_equal 0, users(:one).reload.sets_left

    follow_redirect!
    assert_equal "Making flashcards from 3 files.", page_props["flash"]["notice"]
    assert_empty page_props["errors"]
  end

  test "a list with one file opens that study set" do
    assert_difference("Deck.count") { upload_many("biology_notes.pdf") }
    assert_redirected_to deck_path(Deck.last)
  end

  test "a file that can't be read doesn't stop the others" do
    assert_difference("Deck.count", 2) { upload_many("biology_notes.pdf", "empty.pdf", "long.pdf") }
    assert_redirected_to decks_path

    follow_redirect!
    assert_equal "Making flashcards from 2 files.", page_props["flash"]["notice"]
    assert_equal 1, page_props["errors"]["pdf"].size
    assert_match(/\Aempty\.pdf: We couldn't find text/, page_props["errors"]["pdf"].first)
  end

  test "a file that crashes the reader doesn't stop the others" do
    original = DocumentTextExtractor.instance_method(:call)
    DocumentTextExtractor.define_method(:call) { @extension == "pdf" ? raise(ArgumentError, "odd file") : original.bind_call(self) }
    assert_difference("Deck.count", 1) { upload_many("biology_notes.pdf", "not_a_pdf.txt") }

    follow_redirect!
    assert_match(/\Abiology_notes\.pdf: We couldn't read this file/, page_props["errors"]["pdf"].first)
  ensure
    DocumentTextExtractor.define_method(:call, original)
  end

  test "when none of the files can be read, says why for each" do
    assert_no_difference("Deck.count") { upload_many("empty.pdf", "empty.pdf") }
    assert_redirected_to root_path
    follow_redirect!
    assert_equal 2, page_props["errors"]["pdf"].size
  end

  test "more files than the sets left are refused" do
    left = users(:one).sets_left
    assert_no_difference("Deck.count") { upload_many(*([ "biology_notes.pdf" ] * (left + 1))) }
    assert_redirected_to root_path
    follow_redirect!
    assert_match "study sets left, but you picked #{left + 1} files", page_props["errors"]["pdf"].first
  end

  test "uploading nothing asks for a file" do
    assert_no_difference("Deck.count") { post decks_path, params: { pdf: "" } }
    assert_redirected_to root_path
    follow_redirect!
    assert_equal [ "Choose a file to upload." ], page_props["errors"]["pdf"]
  end

  test "shows your own deck" do
    get deck_path(decks(:biology))
    assert_response :success
  end

  test "cannot see someone else's deck" do
    get deck_path(decks(:other_users))
    assert_response :not_found
  end

  test "generate tries again after the AI failed, without using another set" do
    decks(:biology).update!(status: "failed", error_message: "The AI is busy.")
    assert_no_difference(-> { users(:one).reload.sets_made }) do
      assert_enqueued_with(job: GenerateFlashcardsJob) { post generate_deck_path(decks(:biology)) }
    end
    assert_redirected_to deck_path(decks(:biology))
    assert_equal "processing", decks(:biology).reload.status
  end

  test "a set that has had its cards can't get more from the AI" do
    assert_no_enqueued_jobs { post generate_deck_path(decks(:biology)) }
    assert_equal "ready", decks(:biology).reload.status

    decks(:biology).cards.destroy_all
    assert_no_enqueued_jobs { post generate_deck_path(decks(:biology)) }

    post "/sets/#{decks(:biology).id}/more"
    assert_response :not_found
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
    path = Rails.root.join("tmp/chapters-#{Process.pid}.pdf") # tests run in parallel, so each process needs its own file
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

  test "a set that was cut off fails after a while and can be tried again" do
    deck = decks(:biology)
    deck.update_columns(status: "processing", updated_at: 9.minutes.ago)
    get deck_path(deck)
    assert_equal "processing", page_props["deck"]["status"]

    deck.update_columns(updated_at: 11.minutes.ago)
    get deck_path(deck)
    assert_equal "failed", page_props["deck"]["status"]
    assert_enqueued_with(job: GenerateFlashcardsJob, args: [ deck ]) { post generate_deck_path(deck) }
    assert_equal "processing", deck.reload.status
  end

  test "the list of sets shows a set that was cut off as failed" do
    decks(:biology).update_columns(status: "processing", updated_at: 11.minutes.ago)
    get decks_path
    assert_equal "failed", decks(:biology).reload.status
  end
end
