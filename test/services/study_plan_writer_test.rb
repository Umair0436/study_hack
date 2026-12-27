require "test_helper"

class StudyPlanWriterTest < ActiveSupport::TestCase
  NOTES = "Photosynthesis happens in the chloroplasts. " * 10

  # A writer whose network call returns a canned reply.
  class FakeWriter < StudyPlanWriter
    attr_reader :sent, :prompts

    def initialize(materials, reply:)
      super(materials, api_key: "test-key", model: "main-model", fallback_model: "")
      @replies = Array(reply)
      @prompts = []
    end

    def prompt_sent = sent.dig(:contents, 0, :parts, 0, :text)

    private

    def post(body, _model)
      @sent = body
      @prompts << prompt_sent
      { "candidates" => [ { "content" => { "parts" => [ { "text" => @replies.size > 1 ? @replies.shift : @replies.first } ] } } ] }
    end
  end

  def step(**changes)
    { title: "Cells", details: "Read chapter 1.", file: 1, minutes: 20, importance: "must" }.merge(changes)
  end

  def write(*steps, materials: [ { title: "Notes", text: NOTES } ], title: "Biology")
    @writer = FakeWriter.new(materials, reply: { title:, steps: }.to_json)
    @writer.call
  end

  test "returns the plan's title and steps in order" do
    plan = write(step, step(title: "Energy", file: 2), materials: [ { title: "A", text: NOTES }, { title: "B", text: NOTES } ])
    assert_equal "Biology", plan[:title]
    assert_equal [ { title: "Cells", details: "Read chapter 1.", minutes: 20, importance: "must", material: 0 },
                   { title: "Energy", details: "Read chapter 1.", minutes: 20, importance: "must", material: 1 } ], plan[:steps]
  end

  test "sends every file with its name" do
    write(step, materials: [ { title: "Week 1", text: NOTES }, { title: 'Week "2" <b>', text: "Mitochondria make ATP. " * 10 } ])
    assert_includes @writer.prompt_sent, '<file number="1" name="Week 1">'
    assert_includes @writer.prompt_sent, '<file number="2" name="Week 2 b">'
    assert_includes @writer.prompt_sent, "Mitochondria make ATP."
  end

  test "tidies odd values from the AI" do
    plan = write(step(minutes: 500), step(minutes: 1), step(minutes: 17), step(file: 9), step(importance: "huge"), step(title: " "))
    assert_equal [ 30, 10, 15, 20, 20 ], plan[:steps].pluck(:minutes)
    assert_nil plan[:steps][3][:material]
    assert_equal "should", plan[:steps][4][:importance]
  end

  test "covers a long file to the end and leaves room for the others" do
    long = (1..60_000).map { |i| "word#{i}" }.join(" ")
    write(step, materials: [ { title: "Long", text: long }, { title: "Short", text: "Short file, sent whole. " * 20 } ])

    assert_operator @writer.prompt_sent.length, :<, StudyPlanWriter::MAX_INPUT_CHARS + 5_000
    assert_includes @writer.prompt_sent, "word1 "
    assert_match(/word59\d{3}/, @writer.prompt_sent)
    assert_includes @writer.prompt_sent, "[...]"
    assert_includes @writer.prompt_sent, ("Short file, sent whole. " * 20)
  end

  def topics(*names) = names.each_with_index.map { |topic, i| { number: i + 1, topic: } }

  test "asks once more for topics the plan left out, and puts them in the right place" do
    first = { title: "Biology", outline: topics("Cells", "Energy", "Plants", "Exam tips"), steps: [ step(covers: [ 1 ]), step(title: "Plants", covers: [ 3 ]) ] }
    more = { steps: [ step(title: "Energy", covers: [ 2 ], after: 1), step(title: "Exam tips", covers: [ 4 ], after: 2) ] }
    writer = FakeWriter.new([ { title: "Notes", text: NOTES } ], reply: [ first.to_json, more.to_json ])

    assert_equal [ "Cells", "Energy", "Plants", "Exam tips" ], writer.call[:steps].pluck(:title)
    assert_equal 2, writer.prompts.size
    assert_includes writer.prompts.last, "<left_out>\n2. Energy\n4. Exam tips\n</left_out>"
    refute_includes writer.prompts.last, NOTES, "the files aren't sent twice"
  end

  test "asks only once when every topic has a step" do
    reply = { title: "Biology", outline: topics("Cells", "Energy"), steps: [ step(covers: [ 1, 2 ]) ] }.to_json
    writer = FakeWriter.new([ { title: "Notes", text: NOTES } ], reply:)
    writer.call
    assert_equal 1, writer.prompts.size
  end

  test "too many steps lose the least important ones, not the end of the course" do
    many = Array.new(StudyPlanWriter::MAX_STEPS + 5) { |i| step(title: "Step #{i}", importance: i.between?(10, 14) ? "extra" : "must") }
    titles = write(*many)[:steps].pluck(:title)
    assert_equal many.pluck(:title) - (10..14).map { |i| "Step #{i}" }, titles
  end

  test "leaves out file numbers, which students never see" do
    plan = write(step(details: "Read Chapter 2 in file 1 and the questions from file 3 about keys."))
    assert_equal "Read Chapter 2 and the questions about keys.", plan[:steps].first[:details]
  end

  test "asks for more steps for a bigger course" do
    write(step)
    assert_includes @writer.prompt_sent, "about 4 steps"
    write(step, materials: [ { title: "Big", text: "word " * 16_000 } ])
    assert_includes @writer.prompt_sent, "about 20 steps"
  end

  test "a reply that can't be used is an error" do
    [ "not json", "[]", "{}", { title: "x", steps: [] }.to_json, { title: "x", steps: "none" }.to_json ].each do |reply|
      assert_raises(FlashcardGenerator::Error, reply) { FakeWriter.new([ { title: "Notes", text: NOTES } ], reply:).call }
    end
  end
end
