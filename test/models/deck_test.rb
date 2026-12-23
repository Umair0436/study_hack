require "test_helper"

class DeckTest < ActiveSupport::TestCase
  test "requires a pdf on create" do
    deck = users(:one).decks.build(title: "No file")
    assert_not deck.valid?
    assert_includes deck.errors[:pdf], "Choose a file to upload."
  end

  def deck_from(file, user: users(:one), name: file, questions: [])
    deck = user.decks.create!(title: name, status: "ready", pdf: { io: file_fixture(file).open, filename: name })
    questions.each_with_index { |question, i| deck.cards.create!(question:, answer: "A", position: i) }
    deck
  end

  test "knows the questions from other sets made from the same file" do
    deck_from("biology_notes.pdf", questions: %w[Q1 Q2])
    deck_from("biology_notes.pdf", name: "renamed.pdf", questions: %w[Q3])
    deck_from("long.pdf", questions: %w[Other-file])
    deck_from("biology_notes.pdf", user: users(:two), questions: %w[Other-student])

    assert_equal %w[Q3 Q2 Q1], deck_from("biology_notes.pdf").questions_already_made
  end

  test "waits only for an older set from the same file that is still being made" do
    first = deck_from("biology_notes.pdf")
    second = deck_from("biology_notes.pdf")
    refute second.waiting_for_earlier_set?

    [ first, second ].each { |deck| deck.update!(status: "processing") }
    assert second.waiting_for_earlier_set?
    refute first.waiting_for_earlier_set?, "the older set doesn't wait for the newer one"
    refute deck_from("long.pdf").waiting_for_earlier_set?

    first.update_column(:updated_at, 10.minutes.ago)
    refute second.waiting_for_earlier_set?, "a stuck set doesn't hold up the next one"
  end

  test "a new file has no earlier questions" do
    assert_empty deck_from("long.pdf").questions_already_made
  end
end
