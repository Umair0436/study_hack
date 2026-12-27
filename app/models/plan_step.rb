# One thing to study in a plan, short enough to do in one sitting.
class PlanStep < ApplicationRecord
  # Most important first. When there isn't time for everything, the last ones are left out first.
  IMPORTANCE = %w[must should extra].freeze
  MINUTES = 10..30

  belongs_to :study_plan
  belongs_to :plan_material, optional: true
  has_one :lesson, class_name: "PlanLesson", dependent: :delete

  validates :title, presence: true
  validates :importance, inclusion: { in: IMPORTANCE }
  validates :minutes, inclusion: { in: MINUTES }

  def done?
    done_on.present?
  end
end
