class DecksController < InertiaController
  rate_limit to: 20, within: 1.minute, only: %i[ create generate ],
             with: -> { redirect_to root_path, alert: "Slow down a little and try again." }

  # Stands in for "to the end" when only a first page is given; the extractor stops at the real last page.
  LAST_PAGE = 100_000

  def create
    if Deck.uploads_left_today(Current.user).zero?
      return upload_error("You've used all #{Deck::DAILY_UPLOAD_LIMIT} uploads for today. Come back tomorrow.")
    end

    file = params[:pdf]
    deck = Current.user.decks.build(title: title_from(file), pdf: file, card_count: params[:card_count].to_s.strip.presence)
    return upload_error(deck.errors[:pdf].first || deck.errors[:card_count].first || deck.errors.full_messages.first) unless deck.valid?

    pages, range_error = page_range_from(params, file.original_filename)
    return upload_error(range_error) if range_error

    result = DocumentTextExtractor.new(file.tempfile, file.original_filename, pages:).call
    return upload_error(result.error) unless result.success?

    page_to = pages && [ pages.last, result.page_count ].compact.min
    deck.update!(source_text: result.text, page_count: result.page_count, page_from: pages&.first, page_to:)
    deck.generate_cards_later
    redirect_to deck_path(deck)
  end

  # Every study set, newest first, with how far along you are in each.
  def index
    decks = Current.user.decks.recent.to_a
    ids = decks.map(&:id)
    card_counts = Card.unscoped.where(deck_id: ids).group(:deck_id).count
    known_counts = Card.unscoped.where(deck_id: ids, known: true).group(:deck_id).count
    last_studied = Card.unscoped.where(deck_id: ids).group(:deck_id).maximum(:last_studied_at)

    render inertia: "decks/Index", props: {
      sets: decks.map do |deck|
        cards = card_counts[deck.id] || 0
        {
          id: deck.id, title: deck.title, status: deck.status, card_count: cards,
          page_count: deck.page_count, created_at: deck.created_at,
          known_count: known_counts[deck.id] || 0,
          percent_known: cards.zero? ? 0 : ((known_counts[deck.id] || 0) * 100.0 / cards).round,
          last_studied_at: last_studied[deck.id],
          exam_on: deck.exam_on,
          exam_days_left: deck.exam_on && (deck.exam_on - Date.current).to_i
        }
      end
    }
  end

  def show
    deck = Current.user.decks.find(params[:id])

    render inertia: "decks/Show", props: {
      deck: {
        id: deck.id,
        title: deck.title,
        status: deck.status,
        error_message: deck.error_message,
        page_count: deck.page_count,
        page_from: deck.page_from,
        page_to: deck.page_to,
        page_unit: deck.pdf.attached? && DocumentTextExtractor.extension(deck.pdf.filename.to_s) == "pptx" ? "slide" : "page",
        pasted: deck.pasted,
        word_count: deck.source_text.to_s.split.size,
        text_preview: deck.source_text.to_s.first(1200),
        created_at: deck.created_at
      },
      cards: card_props(deck.cards, schedule: true),
      due_count: deck.cards.to_a.count(&:due?),
      new_count: deck.cards.to_a.count(&:new_card?),
      last_session: last_session_props(deck),
      exam: deck.exam_plan,
      today: Date.current
    }
  end

  # Sets or clears the exam date.
  def update
    deck = Current.user.decks.find(params[:id])

    if deck.update(exam_on: params[:exam_on].presence)
      redirect_to deck_path(deck), notice: deck.exam_on ? "Exam date saved. Here's your plan." : "Exam date removed."
    else
      redirect_to deck_path(deck), inertia: { errors: { exam_on: deck.errors[:exam_on].first } }
    end
  end

  def study
    deck = Current.user.decks.find(params[:id])
    return redirect_to deck_path(deck) if deck.cards.empty? || deck.status != "ready"

    # ?today=1 studies just today's cards from the exam plan.
    # ?due=1 studies the cards due for review (spaced repetition) plus any never studied.
    plan = deck.exam_plan if params[:today].present?
    mode = plan ? "today" : (params[:due].present? ? "due" : "all")
    cards =
      case mode
      when "today" then plan.todays_cards
      when "due" then deck.cards.select { |c| c.due? || c.new_card? }.sort_by { |c| [ c.new_card? ? 1 : 0, c.due_on || Date.current ] }
      else deck.cards
      end
    if cards.empty?
      message = mode == "today" ? "You've done today's cards. See you tomorrow!" : "Nothing is due right now. Come back later!"
      return redirect_to deck_path(deck), notice: message
    end

    render inertia: "decks/Study", props: {
      deck: { id: deck.id, title: deck.title },
      cards: card_props(cards, schedule: true),
      mode: mode,
      daily_goal: DailyReview.new(Current.user).as_json.slice(:done_today, :goal)
    }
  end

  def generate
    deck = Current.user.decks.find(params[:id])
    # A pasted set has no notes for the AI to read.
    return redirect_to deck_path(deck), notice: "This set was made from pasted cards, so there are no notes for the AI to use." if deck.pasted?

    deck.generate_cards_later unless deck.status == "processing"
    redirect_to deck_path(deck)
  end

  def destroy
    Current.user.decks.find(params[:id]).destroy
    redirect_to decks_path, notice: "Study set deleted."
  end

  private

  # With schedule: true, each card also says when it's due and how long each rating would push it back.
  def card_props(cards, schedule: false)
    cards.map do |c|
      props = { id: c.id, question: c.question, answer: c.answer, known: c.known }
      next props unless schedule

      props.merge(due_on: c.due_on, new: c.new_card?, intervals: c.preview_intervals)
    end
  end

  def last_session_props(deck)
    session = deck.study_sessions.order(created_at: :desc).first
    return unless session

    { total: session.total, known_first_try: session.known_first_try, percent: session.percent, created_at: session.created_at }
  end

  def title_from(file)
    return "Untitled set" unless file.respond_to?(:original_filename)

    File.basename(file.original_filename.to_s, ".*").tr("_-", "  ").squish.first(120).presence || "Untitled set"
  end

  # "Only pages 10 to 25": returns [range, nil], [nil, nil] for the whole file, or [nil, error].
  # Blank boxes mean the start or end of the file. Ignored for files without pages (Word, text).
  def page_range_from(params, filename)
    from, to = params[:page_from].to_s.strip.presence, params[:page_to].to_s.strip.presence
    return [ nil, nil ] if (from.nil? && to.nil?) || !DocumentTextExtractor.paged?(filename)

    unit = DocumentTextExtractor.extension(filename) == "pptx" ? "slide" : "page"
    from = from ? Integer(from, 10, exception: false) : 1
    to = to ? Integer(to, 10, exception: false) : LAST_PAGE
    return [ nil, "Enter #{unit} numbers like 10 and 25." ] if from.nil? || to.nil? || from < 1 || to < 1
    return [ nil, "The first #{unit} has to come before the last one." ] if from > to

    [ from..to, nil ]
  end

  def upload_error(message)
    redirect_to root_path, inertia: { errors: { pdf: message } }
  end
end
