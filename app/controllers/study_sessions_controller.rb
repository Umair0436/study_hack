class StudySessionsController < InertiaController
  rate_limit to: 30, within: 1.minute, with: -> { head :too_many_requests }

  # Saves the result of a finished Study mode run.
  def create
    deck = Current.user.decks.find(params[:deck_id])
    deck.study_sessions.create!(params.permit(:total, :known_first_try))
    redirect_to study_deck_path(deck)
  rescue ActiveRecord::RecordInvalid
    redirect_to study_deck_path(deck)
  end
end
