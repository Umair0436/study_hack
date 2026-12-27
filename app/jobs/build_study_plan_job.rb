# Reads a study plan's files, then asks the AI for its steps.
class BuildStudyPlanJob < ApplicationJob
  queue_as :default

  # The student deleted their account, and the plan with it.
  discard_on ActiveJob::DeserializationError, ActiveRecord::RecordNotFound

  def perform(plan)
    return if plan.ready?

    plan.materials.each(&:read_file)
    materials = plan.materials.select { |material| material.source_text.present? }
    return plan.fail_with("We couldn't read any text in your files. Start over with different ones.") if materials.empty?

    result = StudyPlanWriter.new(materials.map { |m| { title: m.title, text: m.source_text } }).call
    save(plan, materials, result)
  rescue FlashcardGenerator::Error => e
    plan.fail_with(e.message)
  rescue StandardError => e
    Rails.logger.error("[BuildStudyPlanJob] plan #{plan.id}: #{e.class}: #{e.message}")
    plan.fail_with("Something went wrong making your plan. Try again.")
  end

  private

  # A plan only counts toward the student's limit once it's made, so a failed one costs nothing.
  def save(plan, materials, result)
    plan.unless_ready do
      plan.steps.delete_all
      result[:steps].each_with_index do |step, i|
        material = materials[step[:material]] if step[:material]
        plan.steps.create!(**step.except(:material), plan_material: material, position: i)
      end
      plan.update!(status: "ready", error_message: nil, title: result[:title].presence || plan.title)
      plan.user.increment!(:plans_made)
    end
  end
end
