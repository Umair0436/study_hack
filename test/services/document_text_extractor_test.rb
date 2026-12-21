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

  test "reads only the slides asked for" do
    slides = (1..4).map { |n| [ "Slide #{n}: #{LINE}", LINE, LINE ] }
    result = DocumentTextExtractor.new(StringIO.new(SupportOffice.pptx(slides)), "deck.pptx", pages: 3..4).call
    assert result.success?, result.error
    assert_equal 4, result.page_count
    assert_includes result.text, "Slide 3"
    refute_includes result.text, "Slide 2"
    assert_match "only has 4 slides. Pick slides between", DocumentTextExtractor.new(StringIO.new(SupportOffice.pptx(slides)), "deck.pptx", pages: 5..6).call.error
  end

  test "ignores a page range for files without pages" do
    result = DocumentTextExtractor.new(StringIO.new(([ LINE ] * 4).join("\n")), "notes.txt", pages: 9..10).call
    assert result.success?
  end
end
