# Has the AI write the lesson for one step of a study plan.
class BuildLessonJob < ApplicationJob
  queue_as :default

  # The student deleted the plan, and the lesson with it.
  discard_on ActiveJob::DeserializationError, ActiveRecord::RecordNotFound

  def perform(lesson)
    return if lesson.ready?

    step = lesson.plan_step
    materials = step.study_plan.materials.select { |material| material.source_text.present? }
    content = LessonWriter.new(
      course: step.study_plan.title, title: step.title, details: step.details,
      files: materials.map { |material| { title: material.title, text: material.source_text } },
      main: materials.index { |material| material.id == step.plan_material_id }
    ).call
    lesson.unless_ready { lesson.update!(status: "ready", error_message: nil, content:) }
  rescue FlashcardGenerator::Error => e
    lesson.fail_with(e.message)
  rescue StandardError => e
    Rails.logger.error("[BuildLessonJob] lesson #{lesson.id}: #{e.class}: #{e.message}")
    lesson.fail_with("Something went wrong making this lesson. Try again.")
  end
end
