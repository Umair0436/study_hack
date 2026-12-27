# Turns the AI's reply for a lesson (see LessonWriter) into the screens the student goes through, and the quiz for after it.
# Tidies the text, mixes the options, and leaves out anything broken, so the pages can trust what they get.
#
# The lesson's screens only teach. Each has a type:
#   intro:   { text:, topics: [ heading ] }
#   idea:    { heading:, simple:, how:, details:, key:, picture: { kind:, title:, items: [ { label:, points:, emoji:, next: } ] } or nil }
#   story:   { heading:, text:, point: }
#   mixup:   { picture: { kind: "compare", ... }, tip: }     two terms that are easy to mix up
#   example: { problem:, steps:, code:, result: }
#   summary: { items: [ { term:, meaning: } ] }
#
# The quiz is a list of tasks. Each has a type:
#   choice:  { question:, options:, answer:, why:, notes: }  answer is the position of the right option,
#                                                            notes says for each option why it's wrong, or nil
#   order:   { question:, options:, answer:, why: }          answer is the options' positions in the right order
#   sort:    { question:, options:, groups:, answer:, why: } answer is the position of each option's group
#   exam:    { question:, points:, mistake:, answer: 1 }     the student says how it went: 1 is right, 0 isn't
class LessonScreens
  TASKS = %w[choice order sort].freeze
  PICTURES = %w[steps cycle timeline layers compare parts].freeze
  WRONG_OPTIONS = 3
  # A right option this many times as long as the longest wrong one gives itself away.
  STANDS_OUT = 1.25
  # How much of the sentence a question is about has to be in the lesson. The AI doesn't always copy it exactly.
  TAUGHT = 0.8
  PICTURE_ITEMS = 2..6
  ORDER_ITEMS = 3..6
  SORT_GROUPS = 2..3
  SORT_ITEMS = 3..8

  def initialize(reply)
    @reply = reply
  end

  # Returns { screens:, quiz:, outcomes: }, or nil when there's nothing left to teach or to ask.
  def call
    parts = @reply.fetch("parts").reject { |part| explanation(part).blank? }
    quiz = [ *Array(@reply["quiz"]).map { |task| task(task) }, exam ].compact
    return if parts.empty? || quiz.empty?

    screens = [ intro(parts), *parts.flat_map { |part| [ idea(part), story(part["story"]), mixup(part) ] }, example, summary ]
    { screens: screens.compact, quiz:, outcomes: lines(@reply["outcomes"]).map(&:upcase_first) }
  end

  private

  def intro(parts)
    text = block(@reply["intro"])
    { type: "intro", text:, topics: lines(parts.pluck("heading")) } if text.present?
  end

  def idea(part)
    # The way it's written in the explanation, or empty when it isn't in there.
    key = explanation(part)[/#{Regexp.escape(line(part["key"]).delete_suffix("."))}/i].to_s
    { type: "idea", heading: line(part["heading"]), simple: block(part["simple"]), how: block(part["how"]), details: block(part["details"]),
      key:, picture: picture(part["picture"]) }
  end

  def explanation(part) = paragraphs(part, "simple", "how", "details")

  def story(story)
    text = paragraphs(story.to_h, "happened", "changed")
    { type: "story", heading: line(story["title"]), text:, point: line(story["point"]) } if text.present?
  end

  # Not when the part's own picture compares things already: that would show the same twice.
  def mixup(part)
    return if part.dig("picture", "kind") == "compare"

    picture = picture("kind" => "compare", "items" => part.dig("mixup", "items"))
    { type: "mixup", picture:, tip: line(part.dig("mixup", "tip")) } if picture && picture[:items].size == 2 && picture[:items].all? { |item| item[:points].any? }
  end

  def summary
    items = Array(@reply["summary"]).map { |item| { term: line(item["term"]), meaning: line(item["meaning"]) } }.reject { |item| item.value?("") }
    { type: "summary", items: } if items.any?
  end

  def picture(picture)
    return unless picture && PICTURES.include?(picture["kind"])

    items = Array(picture["items"]).filter_map do |item|
      label = line(item["label"])
      { label:, points: lines(item["points"]).without(label), emoji: emoji(item["emoji"]), next: line(item["next"]) } if label.present?
    end
    { kind: picture["kind"], title: line(picture["title"]), items: } if PICTURE_ITEMS.cover?(items.size)
  end

  def task(task)
    return if task.nil? || task["question"].blank? || !taught?(task["taught"])

    case task["kind"]
    when "choice" then choice(task)
    when "order" then order(task)
    when "sort" then sort(task)
    end
  end

  # Whether one of the parts explains what a question is about. Otherwise it's about something that's only in the notes.
  def taught?(sentence)
    words = words(sentence)
    words.any? && lesson_words.any? { |lesson| (words & lesson).size >= TAUGHT * words.size }
  end

  # The words of each part's explanation.
  def lesson_words = @lesson_words ||= @reply["parts"].map { |part| words(explanation(part)) }

  def words(text) = text.to_s.downcase.scan(/[[:alnum:]]+/).uniq

  # The options are mixed here and not by the AI, which likes to put the right one first.
  def choice(task)
    answer = line(task["answer"])
    notes = Array(task["wrong"]).to_h { |wrong| [ line(wrong["option"]), line(wrong["mistake"]).presence ] }.except(answer, "")
    wrong = notes.keys
    return if task["question"].blank? || answer.blank? || wrong.empty? || made_up?(wrong, answer)

    options = [ answer, *best(wrong, answer) ].shuffle
    { type: "choice", question: block(task["question"]), options:, answer: options.index(answer), why: block(task["why"]), notes: notes.values_at(*options) }
  end

  # The most tempting wrong options: the ones with a term from the topic, then in the AI's own order.
  # If the right one would stand out by its length, the last of them makes room for the longest one left.
  def best(wrong, answer)
    options = wrong.partition { |option| on_topic?(option) }.flatten
    picked, left = options.take(WRONG_OPTIONS), options.drop(WRONG_OPTIONS)
    longest = left.max_by(&:length)
    return picked if longest.nil? || answer.length <= STANDS_OUT * picked.map(&:length).max

    [ *picked[...-1], [ picked.last, longest ].max_by(&:length) ]
  end

  # "Confidentiality" next to "Financial budgeting" and "Device disposal" can be picked without knowing anything:
  # when the right option is one of the topic's terms, at least two of the wrong ones have to be as well.
  def made_up?(wrong, answer)
    terms.include?(answer.downcase.sub(/\A(an?|the) /, "").delete_suffix(".")) && wrong.count { |option| on_topic?(option) } < 2
  end

  def on_topic?(option) = terms.any? { |term| option.downcase.include?(term) }

  # The terms students mix up with each other in this topic.
  def terms = @terms ||= lines(@reply["terms"]).map(&:downcase)

  def order(task)
    steps = lines(task["items"]).map { |step| unnumbered(step) }.uniq
    return unless ORDER_ITEMS.cover?(steps.size)

    options = mixed(steps)
    { type: "order", question: block(task["question"]), options:, answer: steps.map { |step| options.index(step) }, why: block(task["why"]) }
  end

  def sort(task)
    groups = Array(task["groups"]).map { |group| [ line(group["name"]), lines(group["items"]) ] }.reject { |name, items| name.blank? || items.empty? }
    items = groups.flat_map(&:last)
    # Something in two groups has no right answer.
    return if items.uniq! || groups.uniq!(&:first) || !SORT_GROUPS.cover?(groups.size) || !SORT_ITEMS.cover?(items.size)

    options = items.shuffle
    { type: "sort", question: block(task["question"]), options:, groups: groups.map(&:first),
      answer: options.map { |option| groups.index { |_, group| group.include?(option) } }, why: block(task["why"]) }
  end

  def example
    example = @reply["example"] or return
    screen = { type: "example", problem: block(example["problem"]), steps: lines(example["steps"]).map { |step| unnumbered(step) },
               code: example["code"].to_s.gsub(/^```\w*\n?/, "").strip, result: block(example["result"]) }
    screen if screen[:problem].present? && screen[:steps].any?
  end

  def exam
    exam = @reply["exam"] or return
    screen = { type: "exam", question: block(exam["question"]), points: lines(exam["points"]), mistake: block(exam["mistake"]), answer: 1 }
    screen if screen[:question].present? && screen[:points].any?
  end

  # Shuffled, but never still in the right order.
  def mixed(steps)
    options = steps.shuffle
    options == steps ? steps.rotate : options
  end

  # "Step 2: Repair it" and "2. Repair it" become "Repair it": the page adds its own numbers.
  def unnumbered(step) = step.sub(/\A(step\s*)?\d+[.:)]\s+/i, "")

  # One emoji, or nothing when the AI wrote a word instead.
  def emoji(text)
    text = text.to_s.strip
    text if text.match?(/\A\X\z/) && text.match?(/\p{Extended_Pictographic}|\p{Regional_Indicator}/)
  end

  # A list of short texts, without empty ones and repeats.
  def lines(list) = Array(list).map { |text| line(text) }.compact_blank.uniq

  # One line of plain text. The AI sometimes uses **bold** even when told not to.
  def line(text) = plain(text).squish

  # Several texts as one, each its own paragraph.
  def paragraphs(source, *names) = source.values_at(*names).map { |text| block(text) }.compact_blank.join("\n\n")

  # Plain text that may have line breaks.
  def block(text) = plain(text).strip

  def plain(text) = text.to_s.gsub(/\*\*(\S(?:.*?\S)?)\*\*/, '\1')
end
