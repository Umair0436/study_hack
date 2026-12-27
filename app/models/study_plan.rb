# A step-by-step plan for a whole course, made by the AI from several files at once.
# With an exam date its steps are spread over the days left (see PlanSchedule); without one it's a checklist.
class StudyPlan < ApplicationRecord
  include MadeByAi

  # The most files one plan can be made from.
  MAX_MATERIALS = 6
  # How long a student can say they study each day. The shortest is as long as the longest step,
  # so every step fits in one day.
  DAILY_MINUTES = [ 30, 45, 60, 90, 120, 180, 240 ].freeze
  STUCK_AFTER = 10.minutes

  belongs_to :user
  # The study set its lessons' quiz questions go in as cards. Made with the first one.
  belongs_to :deck, optional: true
  has_many :steps, -> { order(:position) }, class_name: "PlanStep", dependent: :delete_all, inverse_of: :study_plan
  has_many :materials, -> { order(:position) }, class_name: "PlanMaterial", dependent: :destroy, inverse_of: :study_plan

  validates :title, presence: true, length: { maximum: 120 }
  validates :minutes_per_day, inclusion: { in: DAILY_MINUTES, message: "Pick one of the times in the list." }
  validate :exam_date_is_sensible, if: :will_save_change_to_exam_on?

  def build_later
    update!(status: "processing", error_message: nil)
    BuildStudyPlanJob.perform_later(self)
  end

  # The day-by-day plan, or nil when there's no exam ahead.
  def schedule(today: Date.current)
    PlanSchedule.new(self, today:) if exam_on && exam_on >= today
  end

  # What's still to do now, in order: today's steps, or every step when there's no exam ahead.
  def steps_to_do(today: Date.current)
    todo = steps.reject(&:done?)
    today_ids = schedule(today:)&.days&.first&.step_ids
    today_ids ? todo.select { |step| today_ids.include?(step.id) } : todo
  end

  # Adds a quiz question to the plan's own study set. Answering it was the card's first review,
  # so it counts toward the streak and daily goal, and one they got wrong comes back today.
  def add_card(question:, answer:, why:, knew:)
    update!(deck: make_deck) unless deck
    back = [ answer, why ].compact_blank.join("\n\n")
    card = deck.cards.create!(question: question.truncate(Card::MAX_LENGTH), answer: back.truncate(Card::MAX_LENGTH),
                              position: (deck.cards.maximum(:position) || -1) + 1)
    card.rate!(knew ? "good" : "again")
    StudyDay.record!(user)
  end

  # A few lines about the plan for the home page.
  def summary(today: Date.current)
    now = steps_to_do(today:)
    { title:, status:, total: steps.size, done: steps.count(&:done?),
      today_left: (now.size if schedule(today:)), next_step: now.first&.title,
      days_left: exam_on && (exam_on - today).to_i }
  end

  private

  # Like a pasted set, it has no notes of its own and doesn't use up one of the student's sets.
  def make_deck
    user.decks.create!(title: "#{title.truncate(100)}: lesson cards", pasted: true, status: "ready", source_text: "")
  end

  def exam_date_is_sensible
    return if exam_on.nil?

    if exam_on < Date.current
      errors.add(:exam_on, "Pick today or a day in the future.")
    elsif exam_on > 2.years.from_now.to_date
      errors.add(:exam_on, "Pick a date within the next 2 years.")
    end
  end
end
