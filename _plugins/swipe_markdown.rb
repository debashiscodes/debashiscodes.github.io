# Publishes every swipe as plain Markdown, for LLMs and anyone who wants the source:
#
#   /swipes/<name>.md   one deck: title, summary, details, then the cards
#   /llms-full.txt      every deck in one file, newest first (see llmstxt.org)
#
# The files are written after the HTML site, straight from the files in _swipes/,
# so what an LLM reads is exactly what you wrote.
module SwipeMarkdown
  FRONT_MATTER = /\A---\s*\n.*?\n---\s*\n/m

  def self.body(doc)
    File.read(doc.path, encoding: "utf-8").sub(FRONT_MATTER, "").strip
  end

  def self.render(doc, site)
    data = doc.data
    url = site.config["url"].to_s + site.baseurl.to_s + doc.url
    details = ["- URL: #{url}", "- Published: #{data["date"].strftime("%Y-%m-%d")}"]
    details << "- Topic: #{data["topic"]}" if data["topic"]
    details << "- Author: #{data["author"] || site.config["author"]}"
    parts = ["# #{data["title"]}"]
    parts << "> #{data["description"]}" if data["description"]
    parts << details.join("\n")
    parts << body(doc)
    parts.join("\n\n") + "\n"
  end
end

# Before anything renders, give each swipe `cards` (its card count, cover included)
# so any page can show it, whatever order Jekyll renders pages in.
# A card break is a line of just `---`, outside code blocks.
class SwipeCardCount < Jekyll::Generator
  safe true
  priority :high

  def generate(site)
    swipes = site.collections["swipes"]
    return unless swipes

    swipes.docs.each do |doc|
      breaks = 0
      fenced = false
      doc.content.each_line do |line|
        fenced = !fenced if line.lstrip.start_with?("```", "~~~")
        breaks += 1 if !fenced && line.strip == "---"
      end
      doc.data["cards"] = breaks + 2
    end
  end
end

Jekyll::Hooks.register :site, :post_write do |site|
  swipes = site.collections["swipes"]
  next unless swipes

  docs = swipes.docs.sort_by { |d| d.data["date"] }.reverse
  docs.each do |doc|
    path = File.join(site.dest, doc.url.chomp("/") + ".md")
    FileUtils.mkdir_p(File.dirname(path))
    File.write(path, SwipeMarkdown.render(doc, site))
  end

  intro = "# #{site.config["title"]}\n\n> #{site.config["description"]}\n\n" \
          "Every swipe on the site in full, newest first. Cards within a swipe are separated by ---.\n"
  full = [intro] + docs.map { |d| SwipeMarkdown.render(d, site) }
  File.write(File.join(site.dest, "llms-full.txt"), full.join("\n\n"))
end
