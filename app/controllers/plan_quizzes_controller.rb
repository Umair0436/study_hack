# The quiz about a lesson, for after the lesson is completed.
class PlanQuizzesController < InertiaController
  include FindsPlanStep

  rate_limit to: 60, within: 1.minute, only: :update, with: -> { head :too_many_requests }

  before_action :set_step

  def show
    lesson = @step.lesson
    return redirect_to study_plan_step_path(@step) unless @step.done? && lesson&.ready? && lesson.quiz.any?

    render inertia: "plan/Quiz", props: { **step_props, quiz: lesson.quiz, sources: lesson.content["sources"], answers: lesson.answers }
  end

  # Saves the answer to one question: its position in the quiz, and what the student picked.
  def update
    saved = @step.lesson&.answer(params[:question], params[:pick])
    head saved ? :no_content : :unprocessable_entity
  end
end
