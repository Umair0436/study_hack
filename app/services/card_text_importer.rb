# Turns pasted text into flashcards: one card per line, question and answer split by
# a tab (copied from a spreadsheet), " - ", " = " or ": ". Lines without a split are skipped,
# and so are cards the set already has (or that appear twice in the paste).
class CardTextImporter
  SEPARATORS = [ "\t", " - ", " – ", " — ", " = ", ": " ].freeze
  MAX_CARDS = 300
  MAX_LENGTH = 2_000
  # Enough for MAX_CARDS long cards; anything bigger is refused before it's read.
  MAX_TEXT_LENGTH = 200_000

  Result = Struct.new(:cards, :skipped, keyword_init: true)

  # What adding the text to a set did: cards added, lines that weren't cards, cards already there.
  Added = Struct.new(:added, :skipped, :duplicates, keyword_init: true) do
    def notice
      parts = [ "Added #{added} card#{"s" unless added == 1}." ]
      parts << "Skipped #{duplicates} already in this set." if duplicates.positive?
      parts << "Skipped #{skipped} line#{"s" unless skipped == 1} without a question and answer." if skipped.positive?
      parts.join(" ")
    end
  end

  class Error < StandardError; end

  def self.parse(text)
    cards = []
    skipped = 0
    text.to_s.each_line do |line|
      line = line.strip
      next if line.empty?

      question, answer = split(line)
      if question.present? && answer.present? && question.length <= MAX_LENGTH && answer.length <= MAX_LENGTH
        cards << { question:, answer: }
      else
        skipped += 1
      end
    end
    Result.new(cards:, skipped:)
  end

  def self.split(line)
    separator = SEPARATORS.find { |s| line.include?(s) }
    return unless separator

    line.split(separator, 2).map(&:strip)
  end

  # Adds the text's cards to the end of the deck. Raises Error with a message for the student
  # when there's nothing to add or too much at once.
  def self.add_to(deck, text)
    raise Error, "That's too much text at once. Paste up to #{MAX_CARDS} cards at a time." if text.to_s.length > MAX_TEXT_LENGTH

    result = parse(text)
    raise Error, "No cards found. Put one card on each line, like: Capital of France - Paris" if result.cards.empty?
    if result.cards.size > MAX_CARDS
      raise Error, "That's #{result.cards.size} cards. Add up to #{MAX_CARDS} at a time."
    end

    seen = deck.cards.pluck(:question, :answer).to_set { |q, a| key(q, a) }
    fresh = result.cards.select { |c| seen.add?(key(c[:question], c[:answer])) }

    if fresh.any?
      start = (deck.cards.maximum(:position) || -1) + 1
      now = Time.current
      Card.insert_all!(fresh.each_with_index.map do |card, i|
        card.merge(deck_id: deck.id, position: start + i, created_at: now, updated_at: now)
      end)
    end

    Added.new(added: fresh.size, skipped: result.skipped, duplicates: result.cards.size - fresh.size)
  end

  # Same card if the question and answer match, ignoring case and extra spaces.
  def self.key(question, answer)
    [ question.squish.downcase, answer.squish.downcase ]
  end
end
