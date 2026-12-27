# frozen_string_literal: true

class InertiaController < ApplicationController
  inertia_share do
    {
      current_user: Current.user&.as_json(only: [ :id, :name, :email_address, :theme ]),
      decks: Current.user ? deck_summaries : [],
      deck_count: Current.user ? Current.user.decks.count : 0,
      flash: { notice: flash[:notice], alert: flash[:alert] }.compact
    }
  end

  private

  def deck_summaries
    decks = Current.user.decks.recent.limit(50).to_a.each(&:fail_if_stuck)
    card_counts = Card.unscoped.where(deck_id: decks.map(&:id)).group(:deck_id).count

    decks.map do |deck|
      { id: deck.id, title: deck.title, status: deck.status, card_count: card_counts[deck.id] || 0,
        page_count: deck.page_count, created_at: deck.created_at,
        exam_days_left: deck.exam_on && (deck.exam_on - Date.current).to_i }
    end
  end
end
