class DecksController < InertiaController
  rate_limit to: 20, within: 1.minute, only: %i[ create generate ],
             with: -> { redirect_to root_path, alert: "Slow down a little and try again." }

  def create
    if Deck.uploads_left_today(Current.user).zero?
      return upload_error("You've used all #{Deck::DAILY_UPLOAD_LIMIT} uploads for today. Come back tomorrow.")
    end

    file = params[:pdf]
    deck = Current.user.decks.build(title: title_from(file), pdf: file)
    return upload_error(deck.errors[:pdf].first || deck.errors.full_messages.first) unless deck.valid?

    result = PdfTextExtractor.new(file.tempfile).call
    return upload_error(result.error) unless result.success?

    deck.update!(source_text: result.text, page_count: result.page_count)
    deck.generate_cards_later
    redirect_to deck_path(deck)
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
        word_count: deck.source_text.to_s.split.size,
        text_preview: deck.source_text.to_s.first(1200),
        created_at: deck.created_at
      },
      cards: deck.cards.map { |c| { id: c.id, question: c.question, answer: c.answer } }
    }
  end

  def generate
    deck = Current.user.decks.find(params[:id])
    deck.generate_cards_later unless deck.status == "processing"
    redirect_to deck_path(deck)
  end

  def destroy
    Current.user.decks.find(params[:id]).destroy
    redirect_to root_path, notice: "Deck deleted."
  end

  private

  def title_from(file)
    return "Untitled deck" unless file.respond_to?(:original_filename)

    File.basename(file.original_filename.to_s, ".*").tr("_-", "  ").squish.first(120).presence || "Untitled deck"
  end

  def upload_error(message)
    redirect_to root_path, inertia: { errors: { pdf: message } }
  end
end
