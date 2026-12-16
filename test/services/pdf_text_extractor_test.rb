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
end
