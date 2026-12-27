require "test_helper"

class LessonWriterTest < ActiveSupport::TestCase
  NOTES = "Photosynthesis happens in the chloroplasts. " * 10
  REPLY = { parts: [ { heading: "What it is", simple: "Plants make food from light.", key: "food", picture: { kind: "none" } } ],
            quiz: [ { taught: "Plants make food from light.", kind: "choice", question: "Why?", answer: "Right", wrong: %w[A B C].map { |option| { mistake: "Mixed up.", option: } }, why: "Because." } ] }.freeze

  class FakeWriter < LessonWriter
    attr_reader :sent

    def initialize(reply: REPLY, files: [ { title: "Biology", text: NOTES } ])
      super(course: "Biology", title: "Photosynthesis", details: "Read chapter 2.", files:, main: 0, api_key: "test-key", model: "main-model", fallback_model: "")
      @reply = reply
    end

    private

    def post(body, _model)
      @sent = body
      { "candidates" => [ { "content" => { "parts" => [ { "text" => @reply.is_a?(String) ? @reply : @reply.to_json } ] } } ] }
    end
  end

  test "returns the screens, the quiz and the files they're from" do
    lesson = FakeWriter.new.call
    assert_equal [ %w[idea], %w[choice] ], [ lesson[:screens].pluck(:type), lesson[:quiz].pluck(:type) ]
    assert_equal [ "Biology" ], lesson[:sources]
  end

  test "sends the topic and the notes" do
    writer = FakeWriter.new
    writer.call
    prompt = writer.sent.dig(:contents, 0, :parts, 0, :text)
    assert_includes prompt, "Topic: Photosynthesis"
    assert_includes prompt, "<notes>\nPhotosynthesis happens in the chloroplasts."
  end

  test "asks for every kind of picture and question the app can show" do
    writer = FakeWriter.new
    writer.call
    lesson = writer.sent.dig(:generationConfig, :responseSchema, :properties)
    assert_equal [ "none", *LessonScreens::PICTURES ], lesson.dig(:parts, :items, :properties, :picture, :properties, :kind, :enum)
    assert_equal LessonScreens::TASKS, lesson.dig(:quiz, :items, :properties, :kind, :enum)
  end

  test "fails with a message when there's no lesson in the reply" do
    [ { parts: [] }, { parts: nil }, { parts: [ "text" ] }, {}, [], "not json", "" ].each do |bad|
      assert_raises(FlashcardGenerator::Error, bad.inspect) { FakeWriter.new(reply: bad).call }
    end
  end

  test "doesn't ask the AI without enough notes" do
    writer = FakeWriter.new(files: [ { title: "Biology", text: "Too short." } ])
    assert_raises(FlashcardGenerator::Error) { writer.call }
    assert_nil writer.sent
  end
end
