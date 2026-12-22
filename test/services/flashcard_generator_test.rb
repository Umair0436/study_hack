require "test_helper"

class FlashcardGeneratorTest < ActiveSupport::TestCase
  NOTES = "Photosynthesis happens in the chloroplasts. " * 10

  # A generator whose network call returns canned Gemini responses.
  # `reply` is one reply, or a list used one per attempt; an exception in it is raised.
  class FakeGenerator < FlashcardGenerator
    attr_reader :sent, :waits, :models_used

    def initialize(text, reply:, **opts)
      super(text, api_key: "test-key", model: "main-model", fallback_model: "", **opts)
      @replies = Array(reply)
      @waits = []
      @models_used = []
    end

    private

    def wait(seconds) = @waits << seconds

    def post(body, model)
      @sent = body
      @models_used << model
      reply = @replies.size > 1 ? @replies.shift : @replies.first
      raise reply if reply.is_a?(Exception)

      { "candidates" => [ { "content" => { "parts" => [ { "text" => reply } ] } } ] }
    end
  end

  CARDS_JSON = [ { question: "Where?", answer: "Chloroplasts" } ].to_json

  test "retries when the AI is busy, then succeeds" do
    busy = FlashcardGenerator::BusyError.new(FlashcardGenerator::BUSY_MESSAGE)
    generator = FakeGenerator.new(NOTES, reply: [ busy, busy, CARDS_JSON ])

    assert_equal 1, generator.call.size
    assert_equal FlashcardGenerator::RETRY_WAITS.first(2), generator.waits
  end

  test "gives up with a friendly message when the AI stays busy" do
    busy = FlashcardGenerator::BusyError.new(FlashcardGenerator::BUSY_MESSAGE)
    generator = FakeGenerator.new(NOTES, reply: busy)

    error = assert_raises(FlashcardGenerator::BusyError) { generator.call }
    assert_match "busy", error.message
    assert_equal FlashcardGenerator::RETRY_WAITS, generator.waits
  end

  test "moves to the fallback model when the main one is busy" do
    busy = FlashcardGenerator::BusyError.new(FlashcardGenerator::BUSY_MESSAGE)
    generator = FakeGenerator.new(NOTES, reply: [ busy, CARDS_JSON ], fallback_model: "lite-model")

    assert_equal 1, generator.call.size
    assert_equal %w[main-model lite-model], generator.models_used
    assert_empty generator.waits, "no waiting before switching to the fallback"
  end

  test "the fallback model gets the retries" do
    busy = FlashcardGenerator::BusyError.new(FlashcardGenerator::BUSY_MESSAGE)
    generator = FakeGenerator.new(NOTES, reply: busy, fallback_model: "lite-model")

    assert_raises(FlashcardGenerator::BusyError) { generator.call }
    assert_equal [ "main-model" ] + [ "lite-model" ] * (FlashcardGenerator::RETRY_WAITS.size + 1), generator.models_used
  end

  test "keeps at most CARD_COUNT cards" do
    many = (1..FlashcardGenerator::CARD_COUNT + 5).map { |i| { question: "Q#{i}", answer: "A#{i}" } }.to_json
    assert_equal FlashcardGenerator::CARD_COUNT, FakeGenerator.new(NOTES, reply: many).call.size
  end

  test "does not retry a rejected key" do
    generator = FakeGenerator.new(NOTES, reply: FlashcardGenerator::Error.new("The AI key was rejected."))

    assert_raises(FlashcardGenerator::Error) { generator.call }
    assert_empty generator.waits
  end

  test "returns cards from the AI reply" do
    reply = [ { question: "Where?", answer: "Chloroplasts" }, { question: " ", answer: "dropped" } ].to_json
    generator = FakeGenerator.new(NOTES, reply:)

    assert_equal [ { question: "Where?", answer: "Chloroplasts" } ], generator.call
    assert_includes generator.sent[:contents][0][:parts][0][:text], "<notes>"
  end

  test "trims very long notes before sending" do
    generator = FakeGenerator.new("word " * 50_000, reply: [ { question: "q", answer: "a" } ].to_json)
    generator.call
    assert_operator generator.sent[:contents][0][:parts][0][:text].length, :<, FlashcardGenerator::MAX_INPUT_CHARS + 2_000
  end

  test "explains a missing key" do
    error = assert_raises(FlashcardGenerator::Error) { FlashcardGenerator.new(NOTES, api_key: "").call }
    assert_match "GEMINI_API_KEY", error.message
  end

  test "refuses notes that are too short" do
    assert_raises(FlashcardGenerator::Error) { FakeGenerator.new("hi", reply: "[]").call }
  end

  test "an unreadable reply is an error" do
    assert_raises(FlashcardGenerator::Error) { FakeGenerator.new(NOTES, reply: "not json").call }
  end

  test "an empty reply is an error" do
    assert_raises(FlashcardGenerator::Error) { FakeGenerator.new(NOTES, reply: "[]").call }
  end

  test "asks for and keeps the number of cards chosen" do
    many = (1..20).map { |i| { question: "Q#{i}", answer: "A#{i}" } }.to_json
    generator = FakeGenerator.new(NOTES, reply: many, card_count: 12)
    assert_equal 12, generator.call.size
    assert_includes generator.sent[:contents][0][:parts][0][:text], "exactly 12 flashcards"
  end

  test "a chosen number is kept within the limits" do
    many = (1..80).map { |i| { question: "Q#{i}", answer: "A#{i}" } }.to_json
    assert_equal FlashcardGenerator::MAX_CARDS, FakeGenerator.new(NOTES, reply: many, card_count: 500).call.size
  end
end

class FlashcardGeneratorKeyErrorTest < ActiveSupport::TestCase
  FakeResponse = Struct.new(:code, :body)

  def message_for(code, google_message)
    body = { error: { message: google_message } }.to_json
    FlashcardGenerator.new("x").send(:key_error_message, FakeResponse.new(code.to_s, body))
  end

  test "explains a suspended project" do
    assert_match "suspended", message_for(403, "Permission denied: Consumer 'projects/1' has been suspended.")
  end

  test "explains an invalid key" do
    assert_match "isn't valid", message_for(400, "API key not valid. Please pass a valid API key.")
  end

  test "falls back to a general message" do
    assert_match "rejected", message_for(403, "Something else")
  end
end

class CardRewriterTest < ActiveSupport::TestCase
  class FakeRewriter < CardRewriter
    attr_reader :sent

    def initialize(card, reply:)
      super(card, api_key: "test-key", model: "main-model", fallback_model: "")
      @reply = reply
    end

    private

    def post(body, _model)
      @sent = body
      { "candidates" => [ { "content" => { "parts" => [ { "text" => @reply } ] } } ] }
    end
  end

  setup do
    @deck = decks(:biology)
    @deck.update!(source_text: "Photosynthesis happens in the chloroplasts. " * 10)
    @card = cards(:first)
  end

  test "returns one new card and tells the AI what to replace and avoid" do
    @deck.cards.create!(question: "What makes ATP?", answer: "Mitochondria", position: 1)
    reply = [ { question: "Q1", answer: "A1" }, { question: "Q2", answer: "A2" } ].to_json
    rewriter = FakeRewriter.new(@card, reply: reply)

    assert_equal({ question: "Q1", answer: "A1" }, rewriter.call)
    prompt = rewriter.sent.dig(:contents, 0, :parts, 0, :text)
    assert_includes prompt, "Question: Where does photosynthesis happen?"
    assert_includes prompt, "- What makes ATP?"
    assert_includes prompt, "Write 1 new flashcard"
  end
end
