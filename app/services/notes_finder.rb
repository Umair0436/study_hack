# Finds the parts of a course's files that are about one topic, so a lesson only sends the AI those
# and not the whole course. Plain word matching, no AI: rare words count for more, and so do headings
# the topic names, like "Module 12" or "section 8.6".
class NotesFinder
  PIECE_CHARS = 1_500
  # Words in the topic's title say more than words in its description.
  TITLE_WEIGHT = 3
  # A named heading is the best clue of all.
  HEADING_WEIGHT = 4
  # Pieces from the file the step is about are preferred over the other files.
  MAIN_FILE_WEIGHT = 2
  # Words about how to study, not what.
  STUDY_WORDS = %w[
    a able an and as at be by for from how in into is it its of on or the their to under what with
    read study review learn examine practise practice understand understanding chapter section module lecture topic introduction basic
  ].to_set.freeze

  Piece = Struct.new(:file, :index, :text, :counts)

  # files: a list of { title:, text: }. main: the position of the file the topic is mostly in, or nil.
  def initialize(files, title:, details: "", main: nil, limit: 18_000)
    @files = files
    @title = title
    @details = details
    @main = main
    @limit = limit
  end

  # The best parts, in the order they come in the files: a list of { title:, text: }.
  def call
    return @files if @files.sum { |file| file[:text].length } <= @limit

    best.group_by(&:file).sort.map do |file, found|
      { title: @files[file][:title], text: join(found.sort_by(&:index)) }
    end
  end

  private

  def best
    scores = pieces.map { |piece| score(piece) }
    # A topic runs on past its heading, so the pieces around a good one count too.
    ranked = pieces.each_with_index.sort_by do |piece, i|
      around = [ i - 1, i + 1 ].sum { |n| n >= 0 && pieces[n]&.file == piece.file ? scores[n] : 0 }
      [ -(scores[i] + around / 2.0) * (piece.file == @main ? MAIN_FILE_WEIGHT : 1), i ]
    end
    ranked.map(&:first).first(@limit / PIECE_CHARS)
  end

  def score(piece)
    topic.sum do |word, weight|
      count = piece.counts[word]
      count ? weight * rarity(word) * (1 + Math.log(count)) : 0
    end
  end

  def rarity(word)
    @rarity ||= {}
    @rarity[word] ||= Math.log((pieces.size + 1.0) / pieces.count { |piece| piece.counts[word] })
  end

  # The words to look for, each with how much it counts.
  def topic
    @topic ||= begin
      weights = Hash.new(0)
      words(@details).each { |word| weights[word] = 1 }
      words(@title).each { |word| weights[word] = TITLE_WEIGHT }
      STUDY_WORDS.each { |word| weights.delete(word) }
      headings("#{@title} #{@details}").each { |heading| weights[heading] = HEADING_WEIGHT }
      weights
    end
  end

  def pieces
    @pieces ||= @files.each_with_index.flat_map do |file, i|
      # Cut at a space when there is one, so words stay whole.
      file[:text].scan(/.{1,#{PIECE_CHARS}}(?:\s|\z)|.{1,#{PIECE_CHARS}}/m).each_with_index.map do |text, index|
        Piece.new(i, index, text, (words(text) + headings(text)).tally)
      end
    end
  end

  # NFKC turns the joined letters PDFs use (like the "fi" in "definition") back into plain ones.
  def words(text)
    text.unicode_normalize(:nfkc).downcase.scan(/\d+(?:\.\d+)+|[[:alnum:]]+/).map { |word| singular(word) }
  end

  # "Modules 59, 60 and 61", "Lectures 1 to 3" and "Module:59" become "module 59", "module 60" and so on.
  def headings(text)
    number = /\d+(?:\.\d+)*/
    text.downcase.scan(/([[:alpha:]]+)[\s:#.-]+(#{number}(?:(?:\s*,\s*and\s+|\s*,\s*|\s+and\s+|\s*&\s*|\s+to\s+|\s+through\s+|\s*[-–]\s*)#{number})*)/).flat_map do |word, list|
      numbers = list.scan(number)
      first, last = numbers.map(&:to_i)
      numbers = (first..last).map(&:to_s) if numbers.size == 2 && list.match?(/to|through|[-–]/) && last.between?(first, first + 20)
      numbers.map { |n| "#{singular(word)} #{n}" }
    end
  end

  def singular(word)
    word.length > 3 ? word.delete_suffix("s") : word
  end

  def join(found)
    found.slice_when { |a, b| b.index != a.index + 1 }.map { |run| run.map(&:text).join }.join("\n[...]\n")
  end
end
