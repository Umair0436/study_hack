# Students can fix the AI's cards: edit, delete, add their own, or ask the AI for a new version of one.
# Study mode also rates cards here, which schedules when each one comes back (spaced repetition).
class CardsController < InertiaController
  # Counted for each student: a whole class can share one internet address.
  rate_limit to: 120, within: 1.minute, by: -> { Current.user.id }, only: %i[ review create update destroy import ],
             with: -> { head :too_many_requests }
  rate_limit to: 10, within: 1.minute, by: -> { Current.user.id }, only: :regenerate, name: "ai",
             with: -> { redirect_back_or_to root_path, notice: "Slow down a little and try again." }

  before_action :set_deck
  before_action :set_card, except: %i[ create import ]

  def create
    card = @deck.cards.build(card_params.merge(position: (@deck.cards.maximum(:position) || -1) + 1))
    if card.save
      redirect_to deck_path(@deck), notice: "Card added."
    else
      redirect_to deck_path(@deck), inertia: { errors: card.errors.to_hash(true).transform_values(&:first) }
    end
  end

  # Adds every "question - answer" line of the pasted text as a new card at the end of the set.
  def import
    added = CardTextImporter.add_to(@deck, params[:text])
    redirect_to deck_path(@deck), notice: added.notice
  rescue CardTextImporter::Error => e
    redirect_to deck_path(@deck), inertia: { errors: { text: e.message } }
  end

  def update
    if @card.update(card_params)
      redirect_to deck_path(@deck), notice: "Card saved."
    else
      redirect_to deck_path(@deck), inertia: { errors: @card.errors.to_hash(true).transform_values(&:first) }
    end
  end

  def destroy
    @card.destroy
    redirect_to deck_path(@deck), notice: "Card deleted."
  end

  # Replaces the card's question and answer with a fresh one from the AI. Its study history starts over.
  def regenerate
    if @deck.pasted?
      return redirect_to deck_path(@deck), notice: "This set was made from pasted cards, so there are no notes for the AI to use."
    end

    fresh = CardRewriter.new(@card).call
    @card.update!(question: fresh[:question], answer: fresh[:answer], known: false, last_studied_at: nil,
                  due_on: nil, counted_on: nil, reps: 0, interval_days: 0, lapses: 0, ease: 2.5)
    redirect_to deck_path(@deck), notice: "Here's a new version of that card."
  rescue FlashcardGenerator::Error => e
    redirect_to deck_path(@deck), notice: e.message
  end

  # Study mode rates each card the first time it comes up in a round: again, hard, good or easy.
  # (Older pages send knew: true/false, which counts as good/again.)
  def review
    rating = params[:rating].presence || (ActiveModel::Type::Boolean.new.cast(params[:knew]) ? "good" : "again")
    return head :unprocessable_entity unless Card::RATINGS.include?(rating)

    # Locked, so a double tap can't count the card twice.
    @card.with_lock do
      counts = @card.counts?
      @card.rate!(rating)
      StudyDay.record!(Current.user) if counts
    end
    head :no_content
  end

  private

  def set_deck
    @deck = Current.user.decks.find(params[:deck_id])
  end

  def set_card
    @card = @deck.cards.find(params[:id])
  end

  def card_params
    params.permit(:question, :answer).transform_values { |v| v.to_s.strip }
  end
end
