class HomeController < InertiaController
  def index
    render inertia: "Home", props: {
      uploads_left: Deck.uploads_left_today(Current.user)
    }
  end
end
