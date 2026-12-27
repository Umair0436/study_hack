require "test_helper"

class BuildStudyPlanJobTest < ActiveJob::TestCase
  setup do
    @user = users(:one)
    @plan = StudyPlan.create!(user: @user, title: "Your study plan")
  end

  # Replaces the AI with a fake that returns `result` (or raises it). Remembers what it was given.
  def with_fake_ai(result)
    test = self
    StudyPlanWriter.define_singleton_method(:new) do |materials, **|
      test.instance_variable_set(:@given, materials)
      Object.new.tap { |fake| fake.define_singleton_method(:call) { result.is_a?(Exception) ? raise(result) : result } }
    end
    yield
  ensure
    StudyPlanWriter.singleton_class.send(:remove_method, :new)
  end

  def result(*materials)
    { title: "Biology", steps: materials.each_with_index.map { |material, i|
      { title: "Step #{i + 1}", details: "Read it.", minutes: 20, importance: "must", material: } } }
  end

  def add_file(name, position: 0)
    @plan.materials.create!(title: name, position:, file: { io: file_fixture(name).open, filename: name })
  end

  def add_set
    @plan.materials.create!(title: "Biology notes", deck: decks(:biology), source_text: decks(:biology).source_text)
  end

  test "reads the files and saves the steps in order" do
    add_set
    file = add_file("biology_notes.pdf", position: 1)
    with_fake_ai(result(1, 0, nil)) { BuildStudyPlanJob.perform_now(@plan) }

    @plan.reload
    assert_equal [ "ready", "Biology" ], [ @plan.status, @plan.title ]
    assert_equal [ "Step 1", "Step 2", "Step 3" ], @plan.steps.map(&:title)
    assert_equal [ file, @plan.materials.first, nil ], @plan.steps.map(&:plan_material)
    assert_includes @given.last[:text], "Calvin cycle"
    assert_equal 1, @user.reload.plans_made
    assert_not file.reload.file.attached?, "only the text is kept"
  end

  test "a slow plan that was tried again only counts once" do
    add_set
    slow = StudyPlan.find(@plan.id)
    again = StudyPlan.find(@plan.id)
    travel(StudyPlan::STUCK_AFTER + 1.minute) { again.fail_if_stuck; again.build_later }
    with_fake_ai(result(0)) { [ slow, again ].each { |plan| BuildStudyPlanJob.perform_now(plan) } }

    assert_equal [ "ready", 1 ], [ @plan.reload.status, @plan.steps.count ]
    assert_equal 1, @user.reload.plans_made
  end

  test "carries on without a file it can't read" do
    empty = add_file("empty.pdf")
    good = add_file("biology_notes.pdf", position: 1)
    with_fake_ai(result(0)) { BuildStudyPlanJob.perform_now(@plan) }

    assert_equal "ready", @plan.reload.status
    assert_equal good, @plan.steps.first.plan_material, "steps point at the right file"
    assert empty.reload.error_message.present?
  end

  test "fails without asking the AI when no file can be read" do
    add_file("empty.pdf")
    with_fake_ai(RuntimeError.new("shouldn't be asked")) { BuildStudyPlanJob.perform_now(@plan) }
    assert_equal "failed", @plan.reload.status
    assert_match "couldn't read any text", @plan.error_message
  end

  test "a failed plan keeps its message and doesn't use up a plan" do
    add_set
    with_fake_ai(FlashcardGenerator::Error.new("The AI is busy.")) { BuildStudyPlanJob.perform_now(@plan) }
    assert_equal [ "failed", "The AI is busy." ], [ @plan.reload.status, @plan.error_message ]

    with_fake_ai(RuntimeError.new("boom")) { BuildStudyPlanJob.perform_now(@plan) }
    assert_match "Try again", @plan.reload.error_message
    assert_equal 0, @user.reload.plans_made
  end
end
