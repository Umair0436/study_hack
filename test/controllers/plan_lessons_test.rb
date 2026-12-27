require "test_helper"

class PlanLessonsTest < ActionDispatch::IntegrationTest
  include ActiveJob::TestHelper

  CONTENT = { screens: [ { type: "idea", heading: "H", simple: "T", how: "", details: "", key: "", picture: nil } ],
              quiz: [ { type: "choice", question: "Q", options: %w[A B], answer: 0, why: "W", notes: [ nil, "N" ] } ],
              outcomes: [ "Explain T" ], sources: [ "Notes" ] }.freeze

  setup do
    @user = users(:one)
    sign_in_as @user
    @plan = make_plan(@user)
    @step = @plan.steps.first
  end

  def make_plan(user, steps: 3)
    StudyPlan.create!(user:, title: "Biology", status: "ready").tap do |plan|
      material = plan.materials.create!(title: "Notes", source_text: "Photosynthesis happens in the chloroplasts. " * 10)
      steps.times { |i| plan.steps.create!(title: "Step #{i + 1}", minutes: 30, position: i, plan_material: material) }
    end
  end

  # Replaces the AI with a fake that returns `result` (or raises it). Remembers what it was asked.
  def with_fake_ai(result = CONTENT)
    test = self
    LessonWriter.define_singleton_method(:new) do |**asked|
      test.instance_variable_set(:@asked, asked)
      Object.new.tap { |fake| fake.define_singleton_method(:call) { result.is_a?(Exception) ? raise(result) : result } }
    end
    yield
  ensure
    LessonWriter.singleton_class.send(:remove_method, :new)
  end

  test "looking at a step doesn't ask the AI for anything" do
    assert_no_enqueued_jobs { get study_plan_step_path(@step) }
    assert_response :success
    assert_nil page_props["lesson"]
    assert_equal User::LESSONS_PER_DAY, page_props["lessons_left"]
  end

  test "starting a lesson makes it once and keeps it" do
    with_fake_ai do
      perform_enqueued_jobs { post study_plan_step_lesson_path(@step) }
      assert_redirected_to study_plan_step_path(@step)
    end
    assert_equal [ "Biology", "Step 1", 0 ], @asked.values_at(:course, :title, :main)
    assert_equal [ "Notes" ], @asked[:files].pluck(:title)

    get study_plan_step_path(@step)
    assert_equal "ready", page_props["lesson"]["status"]
    assert_equal "H", page_props["lesson"]["content"]["screens"].first["heading"]
    assert_equal User::LESSONS_PER_DAY - 1, page_props["lessons_left"]

    assert_no_enqueued_jobs { post study_plan_step_lesson_path(@step) }
    get study_plan_path
    assert_equal [ "ready", nil, nil ], page_props["plan"]["steps"].pluck("lesson")
  end

  test "a failed lesson can be tried again and doesn't use up the day" do
    with_fake_ai(FlashcardGenerator::Error.new("The AI is busy.")) { perform_enqueued_jobs { post study_plan_step_lesson_path(@step) } }
    get study_plan_step_path(@step)
    assert_equal [ "failed", "The AI is busy." ], page_props["lesson"].values_at("status", "error_message")
    assert_equal User::LESSONS_PER_DAY, page_props["lessons_left"]

    with_fake_ai { perform_enqueued_jobs { post study_plan_step_lesson_path(@step) } }
    assert_equal "ready", @step.reload_lesson.status
  end

  test "only so many new lessons a day" do
    plan = @plan
    (User::LESSONS_PER_DAY - 1).times { |i| plan.steps.create!(title: "More #{i}", minutes: 10, position: 3 + i) }
    steps = plan.steps.reload.to_a
    steps.first(User::LESSONS_PER_DAY).each { |step| PlanLesson.create!(plan_step: step, status: "ready", started_on: Date.current) }

    assert_no_enqueued_jobs { post study_plan_step_lesson_path(steps.last) }
    assert_nil steps.last.reload_lesson
    get study_plan_step_path(steps.last)
    assert_equal 0, page_props["lessons_left"]

    travel 1.day
    sign_in_as @user # logins expire
    assert_enqueued_with(job: BuildLessonJob) { post study_plan_step_lesson_path(steps.last) }
  end

  test "a lesson that got cut off can be tried again" do
    lesson = PlanLesson.create!(plan_step: @step, started_on: Date.current)
    get study_plan_step_path(@step)
    assert_equal "processing", page_props["lesson"]["status"]

    lesson.update_column(:updated_at, 6.minutes.ago)
    get study_plan_step_path(@step)
    assert_equal "failed", page_props["lesson"]["status"]
  end

  test "completing a lesson stays there and shows the quiz" do
    make_lesson
    get study_plan_step_path(@step)
    assert_equal [ 3, nil ], page_props["lesson"].values_at("questions", "score")
    assert_not page_props["lesson"]["content"].key?("quiz"), "the lesson doesn't come with its questions"
    get study_plan_step_quiz_path(@step)
    assert_redirected_to study_plan_step_path(@step), "the quiz is for after the lesson"

    patch study_plan_step_path(@step), params: { done: true, from_lesson: true }
    assert_redirected_to study_plan_step_path(@step)
    get study_plan_step_quiz_path(@step)
    assert_response :success
    assert_equal [ "Question 0?", "Question 1?", "Question 2?" ], page_props["quiz"].pluck("question")
    assert_equal [ @step.id, true ], page_props["step"].values_at("id", "done")
  end

  test "there's no quiz without a finished lesson" do
    @step.update!(done_on: Date.current)
    get study_plan_step_quiz_path(@step)
    assert_redirected_to study_plan_step_path(@step)

    PlanLesson.create!(plan_step: @step, status: "processing", started_on: Date.current)
    get study_plan_step_quiz_path(@step)
    assert_redirected_to study_plan_step_path(@step)
  end

  test "ticking a step off in the plan goes back to the plan" do
    patch study_plan_step_path(@step), params: { done: true }
    assert_redirected_to study_plan_path
  end

  test "logging back in after starting a lesson ends up on the step" do
    sign_out
    post study_plan_step_lesson_path(@step), headers: { "Referer" => study_plan_step_url(@step) }
    post session_path, params: { email_address: @user.email_address, password: "password" }
    assert_redirected_to study_plan_step_url(@step)
  end

  test "can't open or start someone else's lesson" do
    step = make_plan(users(:two)).steps.first
    get study_plan_step_path(step)
    assert_response :not_found
    assert_no_enqueued_jobs { post study_plan_step_lesson_path(step) }
    assert_response :not_found
  end

  # A finished lesson with three questions. The right answers are options 0, 1 and 2.
  def make_lesson(step = @step, quiz: Array.new(3) { |i| { type: "choice", question: "Question #{i}?", options: %w[A B C], answer: i, why: "Because #{i}.", notes: [ nil, nil, nil ] } })
    PlanLesson.create!(plan_step: step, status: "ready", started_on: Date.current, content: CONTENT.merge(quiz:))
  end

  def answer(question, pick, step: @step)
    patch study_plan_step_quiz_path(step), params: { question:, pick: }, as: :json
  end

  # One question of every type.
  def every_type
    [
      { type: "choice", question: "Which?", options: %w[A B], answer: 0, why: "", notes: [ nil, "N" ] },
      { type: "order", question: "Put them in order.", options: %w[Last First Middle], answer: [ 1, 2, 0 ], why: "Time." },
      { type: "sort", question: "Fruit or not?", options: %w[Apple Car Pear], groups: %w[Fruit Other], answer: [ 0, 1, 0 ], why: "You eat it." },
      { type: "exam", question: "Explain T.", points: [ "One.", "Two." ], mistake: "Forgetting two.", answer: 1 }
    ]
  end

  test "every type of question is saved and becomes a card" do
    lesson = make_lesson(quiz: every_type)
    [ 1, [ 1, 2, 0 ], [ 0, 0, 0 ] ].each_with_index do |pick, question|
      answer(question, pick)
      assert_response :no_content, "question #{question}"
    end
    assert_nil lesson.reload.score, "the exam question isn't answered yet"
    answer(3, 0)

    assert_equal [ 1, [ 1, 2, 0 ], [ 0, 0, 0 ], 0 ], lesson.reload.answers
    assert_equal({ right: 1, total: 4 }, lesson.score)
    assert_equal [
      [ "Which?", "A", false ],
      [ "Put them in order.", "1. First\n2. Middle\n3. Last\n\nTime.", true ],
      [ "Fruit or not?\n\n• Apple\n• Car\n• Pear", "Fruit: Apple, Pear\nOther: Car\n\nYou eat it.", false ],
      [ "Explain T.", "• One.\n• Two.\n\nCommon mistake: Forgetting two.", false ]
    ], @plan.reload.deck.cards.pluck(:question, :answer, :known)
  end

  test "refuses answers that don't fit the question" do
    lesson = make_lesson(quiz: every_type)
    [ [ 0, [ 0 ] ], [ 0, "0" ], [ 3, 2 ], [ 3, [ 1 ] ], [ 4, 0 ],
      [ 1, 0 ], [ 1, [ 0, 1 ] ], [ 1, [ 0, 0, 1 ] ], [ 1, [ 0, 1, 3 ] ], [ 1, [ 0, 1, 2, 2 ] ], [ 1, { a: 1 } ],
      [ 2, [ 0, 1 ] ], [ 2, [ 0, 1, 2 ] ], [ 2, [ 0, nil, 1 ] ], [ 2, [ 0, -1, 1 ] ], [ 2, [ 0, { a: 1 }, 1 ] ] ].each do |question, pick|
      answer(question, pick)
      assert_response :unprocessable_entity, [ question, pick ].inspect
    end
    assert_empty lesson.reload.answers
    assert_nil @plan.reload.deck
  end

  test "says which step comes after the lesson" do
    get study_plan_step_path(@step)
    assert_equal({ "id" => @plan.steps.second.id, "title" => "Step 2" }, page_props["next_step"])
    @plan.steps.where.not(id: @step.id).update_all(done_on: Date.current)
    get study_plan_step_path(@step)
    assert_nil page_props["next_step"]
  end

  test "with an exam, there's no next step when today's are done" do
    @plan.update!(exam_on: Date.current + 5)
    patch study_plan_step_path(@step), params: { done: true, from_lesson: true }
    follow_redirect!
    assert_nil page_props["next_step"]
  end

  test "an answer is saved and its question becomes a card" do
    make_lesson
    assert_difference("@user.decks.count", 1) do
      answer(0, 0)
      assert_response :no_content
      answer(2, 1)
    end

    @step.update!(done_on: Date.current)
    get study_plan_step_quiz_path(@step)
    assert_equal [ 0, nil, 1 ], page_props["answers"]

    deck = @plan.reload.deck
    assert_equal [ @user, "Biology: lesson cards", "ready" ], [ deck.user, deck.title, deck.status ]
    assert_equal 0, @user.reload.sets_made, "lesson cards don't use up a study set"
    assert_equal [ [ "Question 0?", "A\n\nBecause 0." ], [ "Question 2?", "C\n\nBecause 2." ] ], deck.cards.pluck(:question, :answer)
    assert_equal [ [ true, Date.current + 1 ], [ false, Date.current ] ], deck.cards.pluck(:known, :due_on), "a wrong one comes back today"
  end

  test "only the first pick counts" do
    lesson = make_lesson
    answer(1, 0)
    assert_no_difference("Card.count") { answer(1, 1) }
    assert_response :no_content
    assert_equal [ nil, 0 ], lesson.reload.answers
    assert_equal 1, @user.study_days.sole.cards_count
  end

  test "answers count toward the streak and daily goal" do
    make_lesson
    3.times { |i| answer(i, i) }
    review = DailyReview.new(@user)
    assert_equal [ 3, 1 ], [ review.done_today, review.streak ]
  end

  test "refuses an answer that isn't there, and lessons that aren't ready" do
    answer(0, 0)
    assert_response :unprocessable_entity
    lesson = make_lesson
    [ [ 3, 0 ], [ 0, 3 ], [ -1, 0 ], [ 0, -1 ], [ nil, 0 ], [ "x", 0 ] ].each do |question, pick|
      answer(question, pick)
      assert_response :unprocessable_entity, [ question, pick ].inspect
    end
    lesson.update!(status: "processing", content: {})
    answer(0, 0)
    assert_response :unprocessable_entity
    assert_empty lesson.reload.answers
    assert_nil @plan.reload.deck
  end

  test "the plan shows how each finished lesson went and the cards" do
    make_lesson
    answer(0, 0)
    get study_plan_path
    assert_nil page_props["plan"]["steps"].first["quiz"]

    answer(1, 0)
    answer(2, 2)
    get study_plan_path
    assert_equal [ { "right" => 2, "total" => 3 }, nil, nil ], page_props["plan"]["steps"].pluck("quiz")
    assert_equal({ "deck_id" => @plan.reload.deck_id, "total" => 3, "due" => 1 }, page_props["plan"]["cards"])
  end

  test "all lessons share one set, and a deleted one is replaced" do
    [ @step, @plan.steps.second ].each { |step| make_lesson(step) }
    answer(0, 0)
    answer(0, 0, step: @plan.steps.second)
    first = @plan.reload.deck
    assert_equal [ 0, 1 ], first.cards.pluck(:position)

    delete deck_path(first)
    answer(1, 1)
    assert_equal 1, @plan.reload.deck.cards.count
  end

  test "deleting the plan keeps its cards, and deleting the account deletes everything" do
    make_lesson
    answer(0, 0)
    assert_no_difference("Card.count") { delete study_plan_path }

    plan = make_plan(@user)
    make_lesson(plan.steps.first)
    answer(0, 0, step: plan.steps.first)
    delete account_path, params: { current_password: "password" }
    assert_empty Deck.where(user_id: @user.id)
    assert_empty StudyPlan.where(user_id: @user.id)
  end

  test "can't answer someone else's lesson" do
    step = make_plan(users(:two)).steps.first
    lesson = make_lesson(step)
    answer(0, 0, step:)
    assert_response :not_found
    assert_empty lesson.reload.answers
  end

  test "deleting the plan deletes its lessons" do
    PlanLesson.create!(plan_step: @step, status: "ready", started_on: Date.current)
    assert_difference("PlanLesson.count", -1) { delete study_plan_path }
  end
end
