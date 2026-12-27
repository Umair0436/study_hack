# One step of the student's study plan: its lesson, and ticking it off.
class PlanStepsController < InertiaController
  include FindsPlanStep

  before_action :set_step

  def show
    lesson = @step.lesson
    lesson&.fail_if_stuck

    render inertia: "plan/Lesson", props: {
      plan_title: @plan.title,
      **step_props,
      lesson: lesson && { status: lesson.status, error_message: lesson.error_message, content: (lesson.content.except("quiz") if lesson.ready?),
                          questions: lesson.quiz.size, score: lesson.score },
      # Opening a lesson that's already made is always free, so this only matters for a new one.
      lessons_left: Current.user.lessons_left_today,
      lessons_per_day: User::LESSONS_PER_DAY
    }
  end

  # Ticks the step as done, or not done again. Completing it from its lesson (from_lesson: true) stays there,
  # because that's where the quiz shows up.
  def update
    done = ActiveModel::Type::Boolean.new.cast(params[:done])
    # Keeps the streak going. The daily goal only counts cards.
    StudyDay.record!(Current.user, cards: 0) if done && !@step.done?
    @step.update!(done_on: done ? @step.done_on || Date.current : nil)

    redirect_to params[:from_lesson].present? ? study_plan_step_path(@step) : study_plan_path
  end
end
