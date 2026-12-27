require "test_helper"

class NotesFinderTest < ActiveSupport::TestCase
  FILLER = "Nothing special happens in this ordinary sentence about the course. " * 60

  # A long file with one heading and text for each module, separated by filler.
  def course(modules)
    modules.map { |heading, text| "#{heading}\n#{text}\n#{FILLER}" }.join("\n")
  end

  def find(files, **topic)
    NotesFinder.new(files, limit: 4_500, **topic).call
  end

  test "short notes are sent whole" do
    files = [ { title: "A", text: "Cells." }, { title: "B", text: "Energy." } ]
    assert_equal files, find(files, title: "Anything")
  end

  test "finds the part about the topic, wherever it is" do
    text = course([ [ "One", "Mitochondria make ATP." ], [ "Two", "Osmosis moves water." ], [ "Three", "Enzymes speed up reactions." ] ])
    found = find([ { title: "Bio", text: } ], title: "Enzymes")
    assert_equal [ "Bio" ], found.pluck(:title)
    assert_includes found.first[:text], "Enzymes speed up reactions."
    assert_operator found.first[:text].length, :<=, 4_600
  end

  test "finds headings named in lists and ranges, however they're written" do
    text = course((1..12).map { |n| [ "Module:#{n}", "Fact number #{n} is here." ] })
    file = [ { title: "Notes", text: } ]
    assert_includes find(file, title: "Security", details: "Read Module 7.").first[:text], "Fact number 7 "

    finder = NotesFinder.new(file, title: "x")
    assert_equal [ "module 59", "module 60", "module 61" ], finder.send(:headings, "Read Modules 59, 60, and 61 today")
    assert_equal [ "lecture 1", "lecture 2", "lecture 3" ], finder.send(:headings, "Lectures 1 to 3")
    assert_equal [ "section 8.6.1", "section 8.6.2" ], finder.send(:headings, "section 8.6.1 and 8.6.2")
  end

  test "reads the joined letters PDFs use" do
    text = course([ [ "One", "A de\uFB01nition of entropy." ], [ "Two", "Other things." ] ])
    assert_includes find([ { title: "P", text: } ], title: "Definition").first[:text], "entropy"
  end

  test "prefers the step's own file but can use the others" do
    text = course([ [ "One", "Photosynthesis in plants." ], [ "Two", "Other things." ] ])
    files = [ { title: "Other", text: }, { title: "Main", text: } ]
    assert_equal "Main", NotesFinder.new(files, title: "Photosynthesis", main: 1, limit: 1_500).call.sole[:title]

    files = [ { title: "Handouts", text: }, { title: "Past paper", text: "Explain photosynthesis." } ]
    assert_equal [ "Handouts", "Past paper" ], find(files, title: "Photosynthesis", main: 1).pluck(:title)
  end

  test "still gives notes when no word matches" do
    assert find([ { title: "A", text: FILLER * 5 } ], title: "Zebra").first[:text].present?
  end
end
