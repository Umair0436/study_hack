# Pulls the plain text out of an uploaded PDF so the AI can turn it into cards.
# Pass pages: (a Range of 1-based page numbers) to read only part of the file.
class PdfTextExtractor
  Result = Struct.new(:text, :page_count, :error, keyword_init: true) do
    def success? = error.nil?
  end

  # Below this many characters we assume the PDF is a scan/photo with no real text.
  MIN_TEXT_LENGTH = 200

  # The message when someone asks for pages the file doesn't have.
  def self.out_of_range_message(page_count, unit = "page")
    "This file only has #{page_count} #{unit}#{page_count == 1 ? '' : 's'}. Pick #{unit}s between 1 and #{page_count}."
  end

  def initialize(io, pages: nil)
    @io = io
    @pages = pages
  end

  def call
    reader = PDF::Reader.new(@io)
    page_count = reader.page_count
    if @pages && @pages.first > page_count
      return Result.new(page_count:, error: self.class.out_of_range_message(page_count))
    end

    pages = @pages ? reader.pages[(@pages.first - 1)..(@pages.last - 1)] : reader.pages
    text = pages.map(&:text).join("\n\n").gsub(/[ \t]+/, " ").gsub(/\n{3,}/, "\n\n").strip

    if text.length < MIN_TEXT_LENGTH
      message = @pages ? "We couldn't find enough text on those pages. Try a bigger range." : "We couldn't find text in this PDF. Scanned notes and photos aren't supported yet."
      return Result.new(page_count:, error: message)
    end

    Result.new(text:, page_count:)
  rescue PDF::Reader::MalformedPDFError, PDF::Reader::UnsupportedFeatureError, PDF::Reader::EncryptedPDFError
    Result.new(error: "We couldn't read this PDF. It may be damaged or password-protected.")
  end
end
