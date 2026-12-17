# frozen_string_literal: true

# Wraps a standalone Markdown image (one that kramdown renders as the only
# thing in its paragraph) in a <figure>, using the alt text as the caption.
#
#   ![Probing the battery](/img.jpg)
#
# becomes
#
#   <figure><img src="/img.jpg" alt="Probing the battery" loading="lazy">
#   <figcaption>Probing the battery</figcaption></figure>
module Figures
  STANDALONE_IMG = %r{<p>\s*(<img\s[^>]*?)\s*/?>\s*</p>}m
  ALT = /\balt="([^"]*)"/

  def self.wrap(html)
    html.gsub(STANDALONE_IMG) do
      tag = Regexp.last_match(1)
      tag += ' loading="lazy"' unless tag.include?("loading=")
      alt = tag[ALT, 1].to_s.strip
      caption = alt.empty? ? "" : "<figcaption>#{alt}</figcaption>"
      "<figure>#{tag}>#{caption}</figure>"
    end
  end
end

Jekyll::Hooks.register [:posts, :documents], :post_convert do |doc|
  next unless doc.respond_to?(:output_ext) && doc.output_ext == ".html"

  doc.content = Figures.wrap(doc.content)
end
