# Teaches one step of a study plan as a row of short screens, and has a quiz for after them.
# LessonScreens describes both, as they are in `content`. `answers` are the student's answers to the quiz.
class PlanLesson < ApplicationRecord
  include MadeByAi

  STUCK_AFTER = 5.minutes

  belongs_to :plan_step

  # Lessons that used up part of a day's limit. A failed one doesn't.
  scope :counted_on, ->(day) { where(started_on: day).where.not(status: "failed") }

  # Starts making the step's lesson, or tries again after it failed. Does nothing if there's one already,
  # or when the student has had all of today's lessons.
  # Locked, so opening two steps at the same moment can't both take the last one.
  def self.start(step, user)
    lesson = user.with_lock do
      lesson = find_or_initialize_by(plan_step: step)
      next if (lesson.persisted? && !lesson.failed?) || user.lessons_left_today.zero?

      lesson.update!(status: "processing", error_message: nil, started_on: Date.current)
      lesson
    end
    BuildLessonJob.perform_later(lesson) if lesson
  end

  # The questions for after the lesson. Empty until the lesson is ready.
  def quiz = content.fetch("quiz", [])

  # Keeps the answer to a quiz question and makes the question a card. number is its position in the quiz.
  # pick looks like the task's own answer: a position, or a list of them. The first one counts, so
  # answering again changes nothing. Returns false if there's no such question or the pick isn't possible.
  # The plan is locked, so a double tap can't make a card twice, and two lessons can't each start a set.
  def answer(number, pick)
    plan = plan_step.study_plan
    plan.with_lock do
      reload
      task = quiz[number] if number.is_a?(Integer) && number >= 0
      next false unless task && possible?(task, pick)
      next true if answers[number]

      update!(answers: answers.dup.tap { |picked| picked[number] = pick })
      plan.add_card(**card(task), knew: pick == task["answer"])
      true
    end
  end

  # How the quiz went, or nil until every question is answered.
  def score
    return if quiz.empty? || quiz.each_index.any? { |number| answers[number].nil? }

    { right: quiz.each_with_index.count { |task, number| answers[number] == task["answer"] }, total: quiz.size }
  end

  private

  def possible?(task, pick)
    options = task["options"]
    case task["type"]
    when "choice" then position?(pick, options.size)
    when "exam" then position?(pick, 2)
    when "order" then pick.is_a?(Array) && pick.size == options.size && options.each_index.all? { |i| pick.include?(i) }
    when "sort" then pick.is_a?(Array) && pick.size == options.size && pick.all? { |group| position?(group, task["groups"].size) }
    end
  end

  def position?(value, size) = value.is_a?(Integer) && value.between?(0, size - 1)

  # The two sides of the task's flashcard. It has to work without the options to tap on.
  def card(task)
    question, options, answer, why = task.values_at("question", "options", "answer", "why")
    case task["type"]
    when "choice"
      { question:, answer: options[answer], why: }
    when "order"
      { question:, answer: answer.each_with_index.map { |option, i| "#{i + 1}. #{options[option]}" }.join("\n"), why: }
    when "sort"
      { question: "#{question}\n\n#{options.map { |option| "• #{option}" }.join("\n")}",
        answer: task["groups"].each_with_index.map { |group, i| "#{group}: #{options.select.with_index { |_, o| answer[o] == i }.join(", ")}" }.join("\n"), why: }
    when "exam"
      { question:, answer: task["points"].map { |point| "• #{point}" }.join("\n"), why: task["mistake"].presence && "Common mistake: #{task["mistake"]}" }
    end
  end
end
