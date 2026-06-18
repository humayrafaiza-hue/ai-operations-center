import * as cheerio from "cheerio";

export interface WebsiteSnapshot {
  url: string;
  title: string;
  description: string;
  headings: string[];
  links: string[];
  textPreview: string;
}

export async function fetchWebsite(url: string): Promise<WebsiteSnapshot> {
  const normalized = url.startsWith("http") ? url : `https://${url}`;

  const response = await fetch(normalized, {
    headers: {
      "User-Agent": "AI-Operations-Center/1.0",
    },
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch website: ${response.status}`);
  }

  const html = await response.text();
  const $ = cheerio.load(html);

  $("script, style, noscript").remove();

  const headings = $("h1, h2, h3")
    .map((_, el) => $(el).text().trim())
    .get()
    .filter(Boolean)
    .slice(0, 20);

  const links = $("a[href]")
    .map((_, el) => $(el).attr("href") ?? "")
    .get()
    .filter((href) => href.startsWith("http"))
    .slice(0, 15);

  const bodyText = $("body").text().replace(/\s+/g, " ").trim();

  return {
    url: normalized,
    title: $("title").text().trim() || "Untitled",
    description:
      $('meta[name="description"]').attr("content")?.trim() ||
      $("p").first().text().trim().slice(0, 300),
    headings,
    links,
    textPreview: bodyText.slice(0, 4000),
  };
}
