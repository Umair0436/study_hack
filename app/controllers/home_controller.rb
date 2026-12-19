class HomeController < InertiaController
  def index
    render inertia: "Home", props: {
      uploads_left: Deck.uploads_left_today(Current.user),
      exams: upcoming_exams,
      review: DailyReview.new(Current.user).as_json
    }
  end

  private

  # Decks with an exam today or later, soonest first.
  def upcoming_exams
    Current.user.decks.where(exam_on: Date.current..).order(:exam_on).includes(:cards).limit(10).map do |deck|
      { id: deck.id, title: deck.title }.merge(deck.exam_plan.as_json)
    end
  end
end
