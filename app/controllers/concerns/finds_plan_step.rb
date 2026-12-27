# For the pages about one step of the student's own study plan.
module FindsPlanStep
  extend ActiveSupport::Concern

  private

  def set_step
    @plan = Current.user.study_plan || raise(ActiveRecord::RecordNotFound)
    @step = @plan.steps.find(params[:step_id] || params[:id])
  end

  # What the student sees of the step, and where it goes from there: next_step is null when that's back to the plan.
  def step_props
    following = @plan.steps_to_do.without(@step).first
    {
      step: { id: @step.id, number: @step.position + 1, title: @step.title, details: @step.details, minutes: @step.minutes, done: @step.done? },
      next_step: following && { id: following.id, title: following.title }
    }
  end
end
