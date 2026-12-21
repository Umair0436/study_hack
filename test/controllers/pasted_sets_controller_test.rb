require "test_helper"

class PastedSetsControllerTest < ActionDispatch::IntegrationTest
  setup { sign_in_as users(:one) }

  test "makes a ready set from pasted cards without using an upload" do
    uploads_before = Deck.uploads_left_today(users(:one))
    assert_difference("Deck.count") do
      post pasted_sets_path, params: { title: "  Spanish words ", text: "Hola - Hello\nGracias - Thank you" }
    end
    deck = Deck.last
    assert_redirected_to deck_path(deck)
    assert_equal "Spanish words", deck.title
    assert deck.pasted?
    assert_equal "ready", deck.status
    assert_equal [ "Hola", "Gracias" ], deck.cards.map(&:question)
    assert_equal uploads_before, Deck.uploads_left_today(users(:one))
  end

  test "needs a name" do
    assert_no_difference("Deck.count") { post pasted_sets_path, params: { title: " ", text: "A - B" } }
    assert_redirected_to root_path
  end

  test "makes no set when the text has no cards" do
    assert_no_difference("Deck.count") { post pasted_sets_path, params: { title: "Notes", text: "just notes" } }
    assert_redirected_to root_path
  end

  test "the set page says it was pasted" do
    post pasted_sets_path, params: { title: "Words", text: "A - B" }
    get deck_path(Deck.last)
    assert page_props["deck"]["pasted"]
  end

  test "refuses a paste that is far too long" do
    text = "Q - A\n" * (CardTextImporter::MAX_TEXT_LENGTH / 6 + 1)
    assert_no_difference("Deck.count") { post pasted_sets_path, params: { title: "Big", text: } }
    assert_redirected_to root_path
  end

  test "a pasted set can't ask the AI for cards" do
    post pasted_sets_path, params: { title: "Words", text: "Hola - Hello" }
    deck = Deck.last
    card = deck.cards.first

    assert_no_enqueued_jobs(only: GenerateFlashcardsJob) { post generate_deck_path(deck) }
    assert_redirected_to deck_path(deck)
    assert_equal "ready", deck.reload.status

    post regenerate_deck_card_path(deck, card)
    assert_redirected_to deck_path(deck)
    assert_equal "Hola", card.reload.question
  end
end
