require "zip"

# Pulls the plain text out of an uploaded study file so the AI can turn it into cards.
# Works with PDF, Word (.docx), PowerPoint (.pptx) and plain text (.txt, .md).
# Pass pages: (a Range) to read only some pages of a PDF or slides of a PowerPoint.
class DocumentTextExtractor
  Result = PdfTextExtractor::Result

  ACCEPTED_EXTENSIONS = %w[pdf docx pptx txt md].freeze
  # Only these have real pages (or slides) a person can pick from.
  PAGED_EXTENSIONS = %w[pdf pptx].freeze
  MIN_TEXT_LENGTH = PdfTextExtractor::MIN_TEXT_LENGTH

  UNSUPPORTED_MESSAGE = "This file type isn't supported. Upload a PDF, Word (.docx), PowerPoint (.pptx) or text file.".freeze
  OLD_FORMAT_MESSAGE = "Old Office files (.doc, .ppt) can't be read. Open it and save it as .docx, .pptx or PDF.".freeze

  # Office files are zip archives. Refuse ones that would unpack to something huge.
  MAX_UNPACKED_BYTES = 50.megabytes
  MAX_ENTRIES = 2_000

  def self.extension(filename)
    File.extname(filename.to_s).delete_prefix(".").downcase
  end

  # The message to show for a file we won't read, or nil if its type is fine.
  def self.type_error(filename)
    ext = extension(filename)
    return if ACCEPTED_EXTENSIONS.include?(ext)

    %w[doc ppt].include?(ext) ? OLD_FORMAT_MESSAGE : UNSUPPORTED_MESSAGE
  end

  def self.paged?(filename)
    PAGED_EXTENSIONS.include?(extension(filename))
  end

  def initialize(io, filename, pages: nil)
    @io = io
    @extension = self.class.extension(filename)
    @pages = pages if PAGED_EXTENSIONS.include?(@extension)
  end

  def call
    case @extension
    when "pdf" then PdfTextExtractor.new(@io, pages: @pages).call
    when "docx" then from_office("word/document.xml", "w:p", "w:t")
    when "pptx" then from_slides
    when "txt", "md" then finish(read_text, nil)
    else Result.new(error: self.class.type_error("x.#{@extension}"))
    end
  rescue Zip::Error, Nokogiri::XML::SyntaxError, TooBigError
    Result.new(error: "We couldn't read this file. It may be damaged or password-protected.")
  end

  private

  class TooBigError < StandardError; end

  def read_text
    @io.rewind
    @io.read.to_s.force_encoding(Encoding::UTF_8).scrub("").delete("\u0000")
  end

  # Word: each <w:p> is a paragraph made of <w:t> text runs.
  def from_office(path, paragraph_tag, text_tag)
    xml = zip_entries.fetch(path) { return Result.new(error: "We couldn't find any text in this Word file.") }
    finish(paragraphs(xml, paragraph_tag, text_tag), nil)
  end

  # PowerPoint: one XML file per slide, in slide order.
  def from_slides
    slides = zip_entries.select { |name, _| name.match?(%r{\Appt/slides/slide\d+\.xml\z}) }
                        .sort_by { |name, _| name[/\d+/].to_i }
    count = slides.size
    if @pages
      return Result.new(page_count: count, error: PdfTextExtractor.out_of_range_message(count, "slide")) if @pages.first > count

      slides = slides[(@pages.first - 1)..(@pages.last - 1)]
    end
    text = slides.map { |_, xml| paragraphs(xml, "a:p", "a:t") }.reject(&:empty?).join("\n\n")
    finish(text, count)
  end

  def paragraphs(xml, paragraph_tag, text_tag)
    doc = Nokogiri::XML(xml)
    doc.xpath("//#{paragraph_tag}", doc.root&.namespaces || {})
       .map { |p| p.xpath(".//#{text_tag}", doc.root.namespaces).map(&:text).join }
       .reject(&:blank?).join("\n")
  end

  def zip_entries
    @io.rewind
    entries = {}
    unpacked = 0
    Zip::File.open_buffer(@io) do |zip|
      raise TooBigError if zip.size > MAX_ENTRIES

      zip.each do |entry|
        next unless entry.file? && entry.name.end_with?(".xml")
        next unless entry.name.start_with?("word/document", "ppt/slides/slide")

        unpacked += entry.size
        raise TooBigError if unpacked > MAX_UNPACKED_BYTES
        entries[entry.name] = entry.get_input_stream.read(MAX_UNPACKED_BYTES)
      end
    end
    entries
  end

  def finish(text, page_count)
    text = text.gsub(/[ \t]+/, " ").gsub(/\n{3,}/, "\n\n").strip
    if text.length < MIN_TEXT_LENGTH
      message = @pages ? "We couldn't find enough text on those slides. Try a bigger range." : "We couldn't find enough text in this file to make flashcards."
      return Result.new(page_count:, error: message)
    end

    Result.new(text:, page_count:)
  end
end
