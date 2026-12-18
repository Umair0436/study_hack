class CardsController < InertiaController
  rate_limit to: 120, within: 1.minute, with: -> { head :too_many_requests }

  # Study mode reports whether you knew a card the first time it came up in a round.
  # That's what the exam countdown uses to work out how ready you are.
  def review
    card = Current.user.decks.find(params[:deck_id]).cards.find(params[:id])
    card.update!(known: ActiveModel::Type::Boolean.new.cast(params[:knew]) == true, last_studied_at: Time.current)
    head :no_content
  end
end
