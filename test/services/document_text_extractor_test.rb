require "test_helper"

class DocumentTextExtractorTest < ActiveSupport::TestCase
  LINE = "Mitochondria are the powerhouse of the cell and make ATP through respiration."

  def extract(content, filename)
    DocumentTextExtractor.new(StringIO.new(content), filename).call
  end

  test "reads a Word file" do
    result = extract(SupportOffice.docx([ LINE ] * 4), "notes.docx")
    assert result.success?, result.error
    assert_includes result.text, "powerhouse of the cell"
    assert_nil result.page_count
  end

  test "reads a PowerPoint file slide by slide, in order" do
    slides = (1..10).map { |n| [ "Slide #{n} title", LINE ] }
    result = extract(SupportOffice.pptx(slides), "lecture.pptx")
    assert result.success?, result.error
    assert_equal 10, result.page_count
    assert_operator result.text.index("Slide 2 title"), :<, result.text.index("Slide 10 title")
  end

  test "reads a text file" do
    result = extract("#{LINE}\n" * 4, "notes.txt")
    assert result.success?
    assert_includes result.text, "ATP"
  end

  test "reads a markdown file" do
    assert extract("# Cells\n\n#{LINE * 4}", "notes.md").success?
  end

  test "still reads PDFs" do
    pdf = SupportPdf.build([ [ LINE ] * 5 ])
    assert extract(pdf, "notes.pdf").success?
  end

  test "a file with too little text is refused" do
    result = extract(SupportOffice.docx([ "Hi" ]), "short.docx")
    assert_not result.success?
    assert_match "enough text", result.error
  end

  test "a broken Word file is refused politely" do
    result = extract("this is not a zip", "broken.docx")
    assert_not result.success?
    assert_match "couldn't read", result.error
  end

  test "knows which file types it accepts" do
    assert_nil DocumentTextExtractor.type_error("Notes.PDF")
    assert_nil DocumentTextExtractor.type_error("a.docx")
    assert_match "Old Office", DocumentTextExtractor.type_error("old.doc")
    assert_match "isn't supported", DocumentTextExtractor.type_error("photo.jpg")
  end
end
