# Pulls the plain text out of an uploaded PDF so the AI can turn it into cards.
class PdfTextExtractor
  Result = Struct.new(:text, :page_count, :error, keyword_init: true) do
    def success? = error.nil?
  end

  # Below this many characters we assume the PDF is a scan/photo with no real text.
  MIN_TEXT_LENGTH = 200

  def initialize(io)
    @io = io
  end

  def call
    reader = PDF::Reader.new(@io)
    page_count = reader.page_count
    text = reader.pages.map(&:text).join("\n\n").gsub(/[ \t]+/, " ").gsub(/\n{3,}/, "\n\n").strip

    if text.length < MIN_TEXT_LENGTH
      return Result.new(page_count:, error: "We couldn't find text in this PDF. Scanned notes and photos aren't supported yet.")
    end

    Result.new(text:, page_count:)
  rescue PDF::Reader::MalformedPDFError, PDF::Reader::UnsupportedFeatureError, PDF::Reader::EncryptedPDFError
    Result.new(error: "We couldn't read this PDF. It may be damaged or password-protected.")
  end
end
