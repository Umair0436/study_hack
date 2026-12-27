# The student's step-by-step plan for a whole course. There's one at a time, at /plan.
class StudyPlansController < InertiaController
  rate_limit to: 10, within: 1.minute, only: %i[ create generate ],
             with: -> { redirect_to study_plan_path, alert: "Slow down a little and try again." }

  NO_PLANS_LEFT = "You've made all #{User::PLAN_LIMIT} of your study plans."

  # The form when there's no plan yet, otherwise the plan.
  def show
    plan = Current.user.study_plan
    plan&.fail_if_stuck

    render inertia: "plan/Show", props: {
      plan: plan && plan_props(plan),
      sets: plan ? [] : usable_sets.map { |deck| { id: deck.id, title: deck.title, page_count: deck.page_count } },
      plans_left: Current.user.plans_left,
      max_files: StudyPlan::MAX_MATERIALS,
      daily_minutes: StudyPlan::DAILY_MINUTES,
      today: Date.current
    }
  end

  # Takes study sets the student already has (deck_ids[]), new files (files[]), or both.
  def create
    return redirect_to study_plan_path if Current.user.study_plan
    return fail_with(files: NO_PLANS_LEFT) if Current.user.plans_left.zero?

    decks = usable_sets.where(id: Array.wrap(params[:deck_ids])).to_a
    files = Array.wrap(params[:files]).select { |file| file.respond_to?(:original_filename) }
    problem = problem_with(decks, files)
    return fail_with(files: problem) if problem

    plan = StudyPlan.new(user: Current.user, title: "Your study plan", **time_params)
    return fail_with(first_errors(plan)) unless plan.valid?

    save_with_materials(plan, decks, files)
    plan.build_later
    redirect_to study_plan_path
  rescue ActiveRecord::RecordNotUnique
    # A double click: the first one is already making the plan.
    redirect_to study_plan_path
  end

  # Changes the exam date or the time per day. The days are worked out again without the AI.
  def update
    plan = current_plan
    return redirect_to study_plan_path if plan.update(time_params)

    fail_with(first_errors(plan))
  end

  # Tries again when the AI couldn't make the plan. A finished plan never gets another go, to save AI usage.
  def generate
    plan = current_plan
    plan.build_later if plan.failed?
    redirect_to study_plan_path
  end

  # Not while it's being made, so starting over can't be used to send the AI many requests at once.
  def destroy
    plan = current_plan
    plan.destroy unless plan.processing?
    redirect_to study_plan_path, status: :see_other
  end

  private

  def current_plan
    Current.user.study_plan || raise(ActiveRecord::RecordNotFound)
  end

  # Sets made from a file. Pasted ones have no notes to plan from.
  def usable_sets
    Current.user.decks.recent.where(pasted: false).where.not(source_text: [ nil, "" ])
  end

  # Only what was sent, so changing the time per day leaves the exam date alone.
  def time_params
    values = {}
    values[:exam_on] = params[:exam_on].presence if params.key?(:exam_on)
    values[:minutes_per_day] = params[:minutes_per_day] if params[:minutes_per_day].present?
    values
  end

  def problem_with(decks, files)
    count = decks.size + files.size
    return "Pick at least one study set or file." if count.zero?
    return "A plan can use up to #{StudyPlan::MAX_MATERIALS} files. You picked #{count}." if count > StudyPlan::MAX_MATERIALS

    files.each do |file|
      message = DocumentTextExtractor.type_error(file.original_filename)
      return "#{file.original_filename.truncate(60)}: #{message}" if message
    end
    nil
  end

  def save_with_materials(plan, decks, files)
    StudyPlan.transaction do
      plan.save!
      decks.each_with_index do |deck, i|
        plan.materials.create!(deck:, title: deck.title, source_text: deck.source_text, position: i)
      end
      files.each_with_index do |file, i|
        title = File.basename(file.original_filename, ".*").tr("_", " ").squish.first(120).presence || "File #{i + 1}"
        plan.materials.create!(title:, file:, position: decks.size + i)
      end
    end
  end

  def plan_props(plan)
    materials = plan.materials.without_text.to_a
    {
      title: plan.title, status: plan.status, error_message: plan.error_message,
      exam_on: plan.exam_on, days_left: plan.exam_on && (plan.exam_on - Date.current).to_i,
      minutes_per_day: plan.minutes_per_day,
      materials: materials.map { |m| { id: m.id, title: m.title, deck_id: m.deck_id, error: m.error_message } },
      cards: plan.deck && { deck_id: plan.deck_id, total: plan.deck.cards.to_a.size, due: plan.deck.cards.to_a.count(&:due?) },
      steps: plan.steps.includes(:lesson).map do |step|
        { id: step.id, title: step.title, details: step.details, minutes: step.minutes,
          importance: step.importance, material_id: step.plan_material_id, done: step.done?,
          lesson: step.lesson&.status, quiz: step.lesson&.score }
      end,
      schedule: (plan.schedule if plan.ready?)
    }
  end

  def first_errors(plan)
    plan.errors.to_hash.transform_values(&:first)
  end

  def fail_with(errors)
    redirect_to study_plan_path, inertia: { errors: }
  end
end
