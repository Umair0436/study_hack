# Builds tiny, valid PDFs for tests without needing a PDF library.
module SupportPdf
  module_function

  def build(lines_per_page)
    objects = []
    pages = lines_per_page.map do |lines|
      stream = +"BT /F1 12 Tf 72 720 Td 14 TL\n"
      lines.each { |l| stream << "(#{l.gsub(/[()\\]/) { |c| "\\#{c}" }}) Tj T*\n" }
      stream << "ET"
      stream
    end

    page_ids = pages.each_index.map { |i| 4 + i * 2 }
    objects[1] = "<< /Type /Catalog /Pages 2 0 R >>"
    objects[2] = "<< /Type /Pages /Kids [#{page_ids.map { |id| "#{id} 0 R" }.join(' ')}] /Count #{pages.size} >>"
    objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"
    pages.each_with_index do |stream, i|
      objects[page_ids[i]] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents #{page_ids[i] + 1} 0 R >>"
      objects[page_ids[i] + 1] = "<< /Length #{stream.bytesize} >>\nstream\n#{stream}\nendstream"
    end

    pdf = +"%PDF-1.4\n"
    offsets = []
    (1...objects.size).each do |id|
      offsets[id] = pdf.bytesize
      pdf << "#{id} 0 obj\n#{objects[id]}\nendobj\n"
    end
    xref = pdf.bytesize
    pdf << "xref\n0 #{objects.size}\n0000000000 65535 f \n"
    (1...objects.size).each { |id| pdf << format("%010d 00000 n \n", offsets[id]) }
    pdf << "trailer\n<< /Size #{objects.size} /Root 1 0 R >>\nstartxref\n#{xref}\n%%EOF\n"
  end
end
