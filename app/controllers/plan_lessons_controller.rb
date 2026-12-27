# Starts making the lesson for a study plan step. The step's page shows it once it's ready.
class PlanLessonsController < InertiaController
  include FindsPlanStep

  rate_limit to: 10, within: 1.minute, with: -> { redirect_to study_plan_path, notice: "Slow down a little and try again." }

  before_action :set_step

  def create
    PlanLesson.start(@step, Current.user)
    redirect_to study_plan_step_path(@step)
  end
end
