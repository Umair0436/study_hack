require "test_helper"

class PdfTextExtractorTest < ActiveSupport::TestCase
  def extract(name) = PdfTextExtractor.new(file_fixture(name).open).call

  test "reads text and page count" do
    result = extract("biology_notes.pdf")
    assert result.success?
    assert_equal 2, result.page_count
    assert_includes result.text, "chloroplasts"
  end

  test "refuses a pdf with no text" do
    assert_match "couldn't find text", extract("empty.pdf").error
  end

  test "reads a long pdf with no page limit" do
    result = extract("long.pdf")
    assert result.success?
    assert_equal 31, result.page_count
  end

  test "refuses something that is not a pdf" do
    assert_match "couldn't read", extract("not_a_pdf.txt").error
  end

  def pages_pdf
    StringIO.new(SupportPdf.build((1..5).map { |n| [ "Page #{n} talks about topic #{n} in enough detail to count as real study notes for a test." ] * 3 }))
  end

  test "reads only the pages asked for" do
    result = PdfTextExtractor.new(pages_pdf, pages: 2..3).call
    assert result.success?, result.error
    assert_equal 5, result.page_count
    assert_includes result.text, "topic 2"
    assert_includes result.text, "topic 3"
    refute_includes result.text, "topic 1 "
    refute_includes result.text, "topic 4"
  end

  test "a range past the end stops at the last page" do
    result = PdfTextExtractor.new(pages_pdf, pages: 4..99).call
    assert result.success?, result.error
    assert_includes result.text, "topic 5"
    refute_includes result.text, "topic 3"
  end

  test "a range that starts after the last page is refused" do
    assert_match "only has 5 pages. Pick pages between", PdfTextExtractor.new(pages_pdf, pages: 6..8).call.error
  end
end
