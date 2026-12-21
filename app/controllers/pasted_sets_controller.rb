# Makes a study set from pasted cards, for students who already have their questions and answers.
# It doesn't count toward the daily upload limit, since there's no file and no AI.
class PastedSetsController < InertiaController
  rate_limit to: 20, within: 1.minute, with: -> { redirect_to root_path, alert: "Slow down a little and try again." }

  def create
    title = params[:title].to_s.squish
    deck = Current.user.decks.build(title:, pasted: true, status: "ready", source_text: "")
    unless deck.valid?
      return fail_with(title: title.empty? ? "Give your set a name." : "Keep the name under 120 letters.")
    end

    Deck.transaction do
      deck.save!
      CardTextImporter.add_to(deck, params[:text])
    end
    redirect_to deck_path(deck), notice: "Your set is ready."
  rescue CardTextImporter::Error => e
    fail_with(text: e.message)
  end

  private

  def fail_with(errors)
    redirect_to root_path, inertia: { errors: errors }
  end
end
