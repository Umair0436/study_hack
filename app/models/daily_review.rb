# What a student should study today, across all their study sets, and their streak.
#
# A set with an exam uses the exam plan (due reviews plus today's share of new cards).
# A set without one counts only the cards due for review, so a big new set doesn't nag every day.
class DailyReview
  Item = Struct.new(:deck, :count, :mode, keyword_init: true) do
    def study_path_params = mode == "today" ? { today: 1 } : { due: 1 }
  end

  attr_reader :user, :today

  def initialize(user, today: Date.current)
    @user = user
    @today = today
  end

  def items
    @items ||= user.decks.where(status: "ready").includes(:cards).filter_map do |deck|
      plan = ExamPlan.for(deck, today: today)
      item =
        if plan && !plan.passed?
          Item.new(deck: deck, count: plan.left_today, mode: "today")
        else
          Item.new(deck: deck, count: deck.cards.count { |c| c.due?(today) }, mode: "due")
        end
      item if item.count.positive?
    end.sort_by { |i| [ i.mode == "today" ? 0 : 1, i.deck.exam_on || today, -i.count ] }
  end

  def total
    items.sum(&:count)
  end

  def streak
    @streak ||= StudyDay.streak_for(user, today: today)
  end

  # Also true after finishing a study plan step, which isn't a card.
  def studied_today?
    study_day.present?
  end

  # Cards reviewed today that count, across every set.
  def done_today
    study_day&.cards_count || 0
  end

  def goal
    user.daily_goal
  end

  def goal_reached?
    done_today >= goal
  end

  def as_json(*)
    {
      total: total,
      streak: streak,
      studied_today: studied_today?,
      done_today: done_today,
      goal: goal,
      goal_reached: goal_reached?,
      items: items.map { |i| { id: i.deck.id, title: i.deck.title, count: i.count, mode: i.mode } }
    }
  end

  private

  def study_day
    return @study_day if defined?(@study_day)

    @study_day = user.study_days.find_by(day: today)
  end
end
