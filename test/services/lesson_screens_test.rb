require "test_helper"

class LessonScreensTest < ActiveSupport::TestCase
  # Wrong options the way the AI sends them.
  def self.wrong(*options) = options.map { |option| { mistake: "Mixed up.", option: } }

  CHOICE = { taught: "Plants make food", kind: "choice", question: "Why?", answer: "Right", wrong: wrong("Wrong1", "Wrong2", "Wrong3"), why: "Because." }.freeze
  ORDER = { taught: "Plants make food", kind: "order", question: "In order?", items: [ "1. Wake up", "Step 2: Eat", "Sleep" ], why: "Time." }.freeze
  SORT = { taught: "Plants make food", kind: "sort", question: "Fruit or not?", groups: [ { name: "Fruit", items: %w[Apple Pear] }, { name: "Other", items: [ "Car" ] } ], why: "Food." }.freeze

  STORY = { title: "The shop", happened: "It got dark.", changed: "The plant died.", point: "No light, no food." }.freeze
  MIXUP = { items: [ { label: "Light", points: [ "Comes from the sun" ] }, { label: "Heat", points: [ "Comes from fire" ] } ], tip: "You can see light." }.freeze

  def part(**changes)
    { heading: "Idea", simple: "Plants make food from light.", how: "", details: "", key: "food from light", picture: { kind: "none" } }.merge(changes)
  end

  def reply(**changes)
    { intro: "Plants matter.",
      parts: [ part(how: "It takes water too.", story: STORY, mixup: MIXUP) ],
      example: { problem: "A leaf.", steps: [ "1. Look.", "Step 2: Think." ], code: "```sql\nSELECT 1\n```", result: "Sugar." },
      summary: [ { term: "Light", meaning: "Food for plants." }, { term: "", meaning: "Nothing." } ],
      outcomes: [ "explain light" ],
      quiz: [ CHOICE ],
      exam: { question: "Explain it.", points: [ "One." ], mistake: "Mixing them up." } }.merge(changes)
  end

  def wrong(...) = self.class.wrong(...)

  def lesson(**changes) = LessonScreens.new(JSON.parse(reply(**changes).to_json)).call

  def screens(**changes) = lesson(**changes)[:screens]

  def quiz(**changes) = lesson(**changes)[:quiz]

  def task(task) = quiz(quiz: [ task ]).first

  # The picture of a part.
  def picture(picture) = screens(parts: [ part(picture:) ]).second[:picture]

  test "teaches on the screens and keeps the questions for the quiz" do
    assert_equal %w[intro idea story mixup example summary], screens.pluck(:type)
    assert(screens.none? { |screen| screen.key?(:answer) })
    assert_equal %w[choice exam], quiz.pluck(:type)
    assert_equal [ "Explain light" ], lesson[:outcomes]

    intro, idea, story, mixup, example, summary = screens
    assert_equal [ "Idea" ], intro[:topics]
    assert_equal [ "Plants make food from light.", "It takes water too.", "", "food from light", nil ], idea.values_at(:simple, :how, :details, :key, :picture)
    assert_equal [ "The shop", "It got dark.\n\nThe plant died.", "No light, no food." ], story.values_at(:heading, :text, :point)
    assert_equal [ "compare", %w[Light Heat] ], [ mixup[:picture][:kind], mixup[:picture][:items].pluck(:label) ]
    assert_equal [ [ "Look.", "Think." ], "SELECT 1" ], example.values_at(:steps, :code)
    assert_equal [ { term: "Light", meaning: "Food for plants." } ], summary[:items]
    assert_equal [ [ "One." ], 1 ], quiz.last.values_at(:points, :answer)
  end

  test "doesn't compare the same things twice" do
    compare = { kind: "compare", title: "", items: MIXUP[:items] }
    assert_equal %w[intro idea example summary], screens(parts: [ part(picture: compare, mixup: MIXUP) ]).pluck(:type)
  end

  test "leaves out a mix-up that isn't about two things" do
    [ { items: [], tip: "" }, { items: MIXUP[:items].first(1) }, { items: MIXUP[:items] + [ { label: "Sound", points: [ "x" ] } ] },
      { items: MIXUP[:items].map { |item| item.merge(points: []) } }, nil ].each do |bad|
      assert_equal %w[intro idea example summary], screens(parts: [ part(mixup: bad) ]).pluck(:type), bad.inspect
    end
  end

  test "leaves out questions about something the lesson doesn't explain" do
    parts = [ part, part(simple: "Roots drink water from the soil.") ]
    [ "PLANTS make food, from light!", "Roots drink water from soil.", "Plants make food from the light." ].each do |taught|
      assert_equal %w[choice exam], quiz(parts:, quiz: [ CHOICE.merge(taught:) ]).pluck(:type), taught
    end
    [ "Leaves breathe through small holes.", "Plants drink food from the soil light.", "", nil ].each do |taught|
      assert_equal %w[exam], quiz(parts:, quiz: [ CHOICE.merge(taught:) ]).pluck(:type), taught.inspect
    end
  end

  test "says why each wrong option is wrong" do
    choice = task(CHOICE.merge(wrong: [ { mistake: "**Too** early.", option: "Wrong1" }, { mistake: "", option: "Wrong2" } ]))
    assert_equal({ "Right" => nil, "Wrong1" => "Too early.", "Wrong2" => nil }, choice[:options].zip(choice[:notes]).to_h)
  end

  test "mixes the options and remembers the right one" do
    choice = task(CHOICE)
    assert_equal %w[Right Wrong1 Wrong2 Wrong3], choice[:options].sort
    assert_equal "Right", choice[:options][choice[:answer]]

    order = task(ORDER)
    assert_equal [ "Wake up", "Eat", "Sleep" ], order[:answer].map { |i| order[:options][i] }

    sort = task(SORT)
    assert_equal({ "Apple" => "Fruit", "Pear" => "Fruit", "Car" => "Other" }, sort[:options].zip(sort[:answer].map { |i| sort[:groups][i] }).to_h)
  end

  test "an order task never starts in the right order" do
    30.times { assert_not_equal [ 0, 1, 2 ], task(ORDER)[:answer] }
  end

  # The wrong options shown with this right one. terms are the topic's own.
  def shown(answer, *options, terms: [])
    question = quiz(terms:, quiz: [ CHOICE.merge(answer:, wrong: wrong(*options)) ]).first
    question[:options] - [ answer ] if question[:type] == "choice"
  end

  test "keeps the wrong options the AI put first" do
    assert_equal %w[Cold Hot Warm], shown("Mild", "Warm", "Cold", "Hot", "Lukewarm").sort
  end

  test "makes room for a longer wrong option when the right one would stand out" do
    assert_equal [ "Cold", "Quite a long option", "Warm" ], shown("A fairly long answer", "Warm", "Cold", "Hot", "Quite a long option").sort
    assert_equal %w[Cold Hot Warm], shown("A fairly long answer", "Warm", "Cold", "Hot", "No").sort, "a shorter one wouldn't help"
  end

  test "prefers wrong options that use a term from the topic" do
    assert_equal [ "A cold site", "Hot site", "Warm site" ],
                 shown("Mirror", "Spare laptop", "Hot site", "A cold site", "Warm site", terms: [ "Hot Site", "Warm Site", "Cold Site" ]).sort
  end

  test "leaves out a question about a term when the wrong options aren't terms" do
    terms = [ "Integrity", "Availability", "Confidentiality" ]
    assert_nil shown("Integrity", "Budgeting", "Device disposal", "Availability", terms:)
    assert_nil shown("An integrity.", "Budgeting", "Device disposal", terms:)
    assert_equal 3, shown("Integrity", "Budgeting", "Confidentiality", "Availability", terms:).size
    assert_equal 2, shown("Nobody changed it", "Everybody changed it", "It got lost", terms:).size, "the right one isn't a term"
  end

  test "keeps a picture it can draw and leaves out the rest" do
    items = [ { label: "Hot", points: [ "Fast", "Hot", "" ], emoji: "🔥", next: "" }, { label: "Cold", points: [], emoji: "snow", next: "**2** hours" }, { label: "" } ]
    assert_equal({ kind: "compare", title: "Sites", items: [ { label: "Hot", points: [ "Fast" ], emoji: "🔥", next: "" },
                                                             { label: "Cold", points: [], emoji: nil, next: "2 hours" } ] },
                 picture({ kind: "compare", title: "Sites", items: }))

    [ { kind: "compare", items: items.first(1) }, { kind: "photo", items: }, { kind: "steps" }, nil ].each do |bad|
      assert_nil picture(bad), bad.inspect
    end
  end

  test "keeps emojis made of several characters" do
    %w[👨‍💼 🛡️ ⏱️ 🇵🇰].each do |emoji|
      drawn = picture({ kind: "compare", title: "", items: [ { label: "A", emoji: }, { label: "B", emoji: "1" } ] })
      assert_equal [ emoji, nil ], drawn[:items].pluck(:emoji)
    end
  end

  test "only highlights words that are in the text" do
    assert_equal "", screens(parts: [ part(key: "something else") ]).second[:key]
    assert_equal "", screens(parts: [ part(key: nil) ]).second[:key]
    assert_equal "Plants make food", screens(parts: [ part(key: "plants make food.") ]).second[:key]
  end

  test "leaves out broken questions" do
    [
      CHOICE.merge(wrong: []), CHOICE.merge(wrong: wrong("Right")), CHOICE.merge(wrong: %w[A B]), CHOICE.merge(wrong: nil), CHOICE.merge(answer: ""), CHOICE.merge(question: ""),
      ORDER.merge(items: %w[A B]), ORDER.merge(items: %w[A B B]),
      SORT.merge(groups: SORT[:groups].first(1)), SORT.merge(groups: []),
      SORT.merge(groups: [ { name: "Fruit", items: %w[Apple Pear] }, { name: "Other", items: [ "Apple" ] } ]),
      SORT.merge(groups: [ { name: "Fruit", items: %w[Apple Pear] }, { name: "Fruit", items: [ "Car" ] } ]),
      CHOICE.merge(kind: "essay"), nil
    ].each do |broken|
      assert_equal %w[choice exam], quiz(quiz: [ broken, CHOICE ]).pluck(:type), broken.inspect
    end
  end

  test "a lesson can do without its other screens, but not without ideas and a quiz" do
    bare = { intro: "", parts: [ part ], example: nil, summary: nil }
    assert_equal %w[idea], screens(**bare).pluck(:type)
    assert_equal %w[choice], quiz(exam: { question: "Explain.", points: [] }).pluck(:type)
    assert_nil lesson(parts: [])
    assert_nil lesson(parts: [ part(simple: " ") ])
    assert_nil lesson(quiz: nil, exam: nil)
  end

  test "takes out bold marks" do
    assert_equal "Plants make food.", screens(parts: [ part(simple: "Plants make **food**.") ]).second[:simple]
  end
end
