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

# Builds tiny Word and PowerPoint files for tests. Both are zip archives of XML.
module SupportOffice
  module_function

  def docx(paragraphs)
    body = paragraphs.map { |t| %(<w:p><w:r><w:t>#{t.encode(xml: :text)}</w:t></w:r></w:p>) }.join
    zip("word/document.xml" => %(<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>#{body}</w:body></w:document>))
  end

  def pptx(slides)
    files = slides.each_with_index.to_h do |lines, i|
      paras = lines.map { |t| %(<a:p><a:r><a:t>#{t.encode(xml: :text)}</a:t></a:r></a:p>) }.join
      [ "ppt/slides/slide#{i + 1}.xml",
        %(<?xml version="1.0"?><p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody>#{paras}</p:txBody></p:sp></p:spTree></p:cSld></p:sld>) ]
    end
    zip(files)
  end

  def zip(files)
    buffer = Zip::OutputStream.write_buffer do |out|
      files.each { |name, content| out.put_next_entry(name); out.write(content) }
    end
    buffer.string
  end
end
