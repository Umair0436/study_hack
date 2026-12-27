require "test_helper"

class StudyPlansControllerTest < ActionDispatch::IntegrationTest
  include ActiveJob::TestHelper

  setup do
    @user = users(:one)
    sign_in_as @user
  end

  def make_plan(user: @user, status: "ready", exam_on: nil, steps: 3)
    StudyPlan.create!(user:, title: "Biology", status:, exam_on:).tap do |plan|
      steps.times { |i| plan.steps.create!(title: "Step #{i + 1}", minutes: 30, position: i) }
    end
  end

  def error = page_props["errors"]

  test "needs a log in" do
    sign_out
    get study_plan_path
    assert_redirected_to new_session_path
  end

  test "without a plan it offers the student's own sets that have notes" do
    @user.decks.create!(title: "Pasted", pasted: true, status: "ready", source_text: "")
    get study_plan_path
    assert_response :success
    assert_nil page_props["plan"]
    assert_equal [ "Biology notes" ], page_props["sets"].pluck("title")
    assert_equal User::PLAN_LIMIT, page_props["plans_left"]
  end

  test "makes a plan from sets and new files together" do
    assert_difference("StudyPlan.count") do
      post study_plan_path, params: { deck_ids: [ decks(:biology).id ], files: [ fixture_file_upload("biology_notes.pdf", "application/pdf") ],
                                      exam_on: (Date.current + 10).iso8601, minutes_per_day: 90 }
    end
    assert_redirected_to study_plan_path

    plan = @user.reload.study_plan
    assert_equal [ "processing", Date.current + 10, 90 ], [ plan.status, plan.exam_on, plan.minutes_per_day ]
    assert_equal [ "Biology notes", "biology notes" ], plan.materials.map(&:title)
    assert_equal [ decks(:biology), nil ], plan.materials.map(&:deck)
    assert_equal 0, @user.sets_made, "files here don't use up a study set"
    assert_enqueued_with(job: BuildStudyPlanJob, args: [ plan ])
  end

  test "can't use someone else's set" do
    assert_no_difference("StudyPlan.count") { post study_plan_path, params: { deck_ids: [ decks(:other_users).id ] } }
    follow_redirect!
    assert_match "Pick at least one", error["files"]
  end

  test "refuses too many files, wrong files and a past exam date" do
    pdf = -> { fixture_file_upload("biology_notes.pdf", "application/pdf") }
    bad = Tempfile.new([ "photo", ".jpg" ])
    {
      { files: Array.new(StudyPlan::MAX_MATERIALS + 1) { pdf.call } } => [ "files", "up to 6 files" ],
      { files: [ Rack::Test::UploadedFile.new(bad.path, "image/jpeg") ] } => [ "files", "isn't supported" ],
      { files: [ pdf.call ], exam_on: (Date.current - 1).iso8601 } => [ "exam_on", "future" ],
      { files: [ pdf.call ], minutes_per_day: 7 } => [ "minutes_per_day", "in the list" ]
    }.each do |params, (field, message)|
      assert_no_difference("StudyPlan.count") { post study_plan_path, params: }
      follow_redirect!
      assert_match message, error[field]
    end
  end

  test "one plan at a time, and only so many in total" do
    make_plan
    assert_no_difference("StudyPlan.count") { post study_plan_path, params: { deck_ids: [ decks(:biology).id ] } }

    delete study_plan_path
    @user.update!(plans_made: User::PLAN_LIMIT)
    assert_no_difference("StudyPlan.count") { post study_plan_path, params: { deck_ids: [ decks(:biology).id ] } }
    follow_redirect!
    assert_match "all 3 of your study plans", error["files"]
  end

  test "without an exam date the plan is a checklist" do
    make_plan
    get study_plan_path
    assert_nil page_props["plan"]["schedule"]
    assert_equal [ "Step 1", "Step 2", "Step 3" ], page_props["plan"]["steps"].pluck("title")
  end

  test "setting the exam date gives a plan for each day without the AI" do
    plan = make_plan
    assert_no_enqueued_jobs { patch study_plan_path, params: { exam_on: (Date.current + 5).iso8601 } }
    get study_plan_path
    assert_equal plan.steps.first(1).map(&:id), page_props["plan"]["schedule"]["days"].first["step_ids"]

    patch study_plan_path, params: { minutes_per_day: 120 }
    assert_equal [ Date.current + 5, 120 ], [ plan.reload.exam_on, plan.minutes_per_day ], "changing the time keeps the date"

    patch study_plan_path, params: { exam_on: "" }
    assert_nil plan.reload.exam_on
  end

  test "ticks a step off and back on" do
    step = make_plan.steps.first
    patch study_plan_step_path(step), params: { done: true }
    assert_redirected_to study_plan_path
    assert_equal Date.current, step.reload.done_on

    patch study_plan_step_path(step), params: { done: false }
    assert_nil step.reload.done_on
  end

  test "finishing a step keeps the streak, but isn't a card" do
    step = make_plan.steps.first
    patch study_plan_step_path(step), params: { done: false }
    assert_empty @user.study_days

    patch study_plan_step_path(step), params: { done: true }
    review = DailyReview.new(@user)
    assert_equal [ 1, 0, true ], [ review.streak, review.done_today, review.studied_today? ]

    # Ticking a step that was done before doesn't count again.
    travel 1.day
    sign_in_as @user # logins expire
    patch study_plan_step_path(step), params: { done: true }
    assert_equal 1, @user.study_days.count
  end

  test "can't tick off someone else's step" do
    step = make_plan(user: users(:two)).steps.first
    patch study_plan_step_path(step), params: { done: true }
    assert_response :not_found
    make_plan
    patch study_plan_step_path(step), params: { done: true }
    assert_response :not_found
    assert_nil step.reload.done_on
  end

  test "tries again only after it failed" do
    plan = make_plan
    assert_no_enqueued_jobs { post generate_study_plan_path }
    plan.update!(status: "failed")
    assert_enqueued_with(job: BuildStudyPlanJob) { post generate_study_plan_path }
    assert_equal "processing", plan.reload.status
  end

  test "can't be deleted while it's being made, but a stuck one can" do
    plan = make_plan(status: "processing")
    assert_no_difference("StudyPlan.count") { delete study_plan_path }

    plan.update_column(:updated_at, 11.minutes.ago)
    get study_plan_path
    assert_equal "failed", page_props["plan"]["status"]
    assert_difference("StudyPlan.count", -1) { delete study_plan_path }
  end

  test "deleting a study set keeps the plan" do
    plan = make_plan
    material = plan.materials.create!(title: "Biology notes", deck: decks(:biology), source_text: "Text")
    delete deck_path(decks(:biology))
    assert_nil material.reload.deck_id
  end

  test "deleting the account deletes the plan" do
    plan = make_plan
    plan.materials.create!(title: "Notes", source_text: "Text").tap { |material| plan.steps.first.update!(plan_material: material) }
    assert_difference([ "StudyPlan.count", "PlanMaterial.count" ], -1) { delete account_path, params: { current_password: "password" } }
  end

  test "home shows today's part of the plan" do
    get root_path
    assert_nil page_props["plan"]

    make_plan(exam_on: Date.current + 5)
    get root_path
    assert_equal({ "title" => "Biology", "status" => "ready", "total" => 3, "done" => 0, "today_left" => 1, "next_step" => "Step 1", "days_left" => 5 }, page_props["plan"])
  end
end
