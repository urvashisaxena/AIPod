#!/usr/bin/env node
/**
 * The AI Brief — episode generator.
 *
 * Builds a new episode in episodes/episodes.json using ONLY verbatim data
 * (titles, excerpts, links, dates) fetched from the credible sources listed
 * below. Nothing is paraphrased, invented, or filled in: if a feed cannot be
 * reached, its stories are simply absent and the failure is reported.
 *
 * Usage:  node scripts/update.js [--dry-run] [--max-per-source N]
 *
 * Source policy (see SOURCES.md):
 *  - "news":     established AI publications and official research-lab blogs.
 *  - "research": peer-reviewed venues only (journals). Preprint servers such
 *                as arXiv are deliberately excluded because they are not
 *                peer reviewed.
 */

const fs = require("fs");
const path = require("path");

const SOURCES = [
  // ——— AI publications & credible tech press ———
  { name: "MIT Technology Review — AI", type: "news", url: "https://www.technologyreview.com/topic/artificial-intelligence/feed" },
  { name: "The Verge — AI", type: "news", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml" },
  { name: "Ars Technica — AI", type: "news", url: "https://arstechnica.com/ai/feed/" },
  { name: "VentureBeat — AI", type: "news", url: "https://venturebeat.com/category/ai/feed/" },
  { name: "Wired — AI", type: "news", url: "https://www.wired.com/feed/tag/ai/latest/rss" },

  // ——— Official research-lab & institute blogs (primary sources) ———
  { name: "Google AI Blog", type: "news", url: "https://blog.google/technology/ai/rss/" },
  { name: "OpenAI News", type: "news", url: "https://openai.com/news/rss.xml" },
  { name: "Anthropic News", type: "news", url: "https://www.anthropic.com/rss.xml" },
  { name: "Google DeepMind Blog", type: "news", url: "https://deepmind.google/blog/rss.xml" },
  { name: "Microsoft Research Blog", type: "news", url: "https://www.microsoft.com/en-us/research/feed/" },
  { name: "Berkeley AI Research (BAIR)", type: "news", url: "https://bair.berkeley.edu/blog/feed.xml" },
  { name: "Stanford HAI", type: "news", url: "https://hai.stanford.edu/rss.xml" },

  // ——— Peer-reviewed research venues ONLY ———
  { name: "Journal of Machine Learning Research (JMLR)", type: "research", url: "https://jmlr.org/jmlr.xml" },
  { name: "Nature Machine Intelligence", type: "research", url: "https://www.nature.com/natmachintell.rss" },
  { name: "Nature — Machine Learning subject feed", type: "research", url: "https://www.nature.com/subjects/machine-learning.rss" },
];

/* Curated glossary used ONLY to count term frequency in fetched text.
   Counts are mechanical (case-insensitive substring/word matches) — no
   interpretation is added. */
const GLOSSARY = [
  "agent", "agentic", "LLM", "large language model", "multimodal", "reasoning",
  "transformer", "fine-tuning", "RAG", "retrieval-augmented", "open-weight",
  "open source", "benchmark", "hallucination", "alignment", "safety",
  "inference", "training", "GPU", "chip", "compute", "data center", "robotics",
  "computer vision", "reinforcement learning", "diffusion", "generative",
  "chatbot", "copilot", "AGI", "superintelligence", "regulation", "AI Act",
  "prompt injection", "context window", "distillation", "quantization",
  "synthetic data", "world model", "video generation", "speech", "voice",
  "on-device", "edge AI", "small language model", "MCP", "tool use",
];

const args = process.argv.slice(2);
const DRY_RUN = args.includes("--dry-run");
const maxIdx = args.indexOf("--max-per-source");
const MAX_PER_SOURCE = maxIdx !== -1 ? parseInt(args[maxIdx + 1], 10) || 3 : 3;

/* ————— Minimal RSS/Atom parsing (dependency-free) ————— */

function decodeEntities(s) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");
}

/* Order matters: unwrap CDATA, strip real tags, THEN decode entities — so
   escaped literal text like "&lt;fast&gt;" survives instead of being
   stripped as markup. */
function stripHtml(s) {
  const unwrapped = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  const noTags = unwrapped.replace(/<[^>]*>/g, " ");
  return decodeEntities(noTags).replace(/\s+/g, " ").trim();
}

function firstTag(block, tags) {
  for (const tag of tags) {
    const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
    if (m) return m[1].trim();
  }
  return "";
}

function firstLink(block) {
  const plain = firstTag(block, ["link"]);
  if (plain && !plain.startsWith("<")) return decodeEntities(plain).trim();
  // Atom: <link href="..."/> — prefer rel="alternate" or no rel
  const links = [...block.matchAll(/<link\b[^>]*href="([^"]+)"[^>]*\/?>(?:<\/link>)?/gi)];
  const alt = links.find((l) => !/rel="(?!alternate)/i.test(l[0]));
  return alt ? decodeEntities(alt[1]) : links[0] ? decodeEntities(links[0][1]) : "";
}

function parseFeed(xml) {
  const items = [];
  const blocks = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];
  for (const block of blocks) {
    const title = stripHtml(firstTag(block, ["title"]));
    const link = firstLink(block);
    const rawDesc = firstTag(block, ["description", "summary", "content:encoded", "content"]);
    const excerptFull = stripHtml(rawDesc);
    const excerpt = excerptFull.length > 280 ? excerptFull.slice(0, 277).trimEnd() + "…" : excerptFull;
    const pub = firstTag(block, ["pubDate", "published", "updated", "dc:date"]);
    const date = pub ? new Date(decodeEntities(pub)) : null;
    if (title && link) {
      items.push({ title, link, excerpt, date: date && !isNaN(date) ? date.toISOString() : null });
    }
  }
  return items;
}

async function fetchFeed(source) {
  const res = await fetch(source.url, {
    redirect: "follow",
    signal: AbortSignal.timeout(20000),
    headers: { "user-agent": "TheAIBrief/1.0 (personal local podcast; RSS reader)" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseFeed(await res.text());
}

/* ————— Trend-term counting (purely mechanical) ————— */

function countTerms(corpus) {
  const text = corpus.toLowerCase();
  const counts = [];
  for (const term of GLOSSARY) {
    const t = term.toLowerCase();
    const re = new RegExp(`(?<![a-z0-9])${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`, "g");
    const n = (text.match(re) || []).length;
    if (n > 0) counts.push({ term, count: n });
  }
  return counts.sort((a, b) => b.count - a.count).slice(0, 10);
}

/* ————— Episode assembly ————— */

function isFresh(item, days) {
  if (!item.date) return true; // keep undated items rather than guess a date
  return Date.now() - new Date(item.date).getTime() < days * 24 * 3600 * 1000;
}

function itemText(item) {
  return item.excerpt ? `${item.title}. ${item.excerpt}` : `${item.title}.`;
}

async function main() {
  const repoRoot = path.resolve(__dirname, "..");
  const dataPath = path.join(repoRoot, "episodes", "episodes.json");
  const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));

  console.log(`Fetching ${SOURCES.length} sources…`);
  const results = await Promise.allSettled(SOURCES.map((s) => fetchFeed(s)));

  const news = [];
  const research = [];
  const failures = [];

  results.forEach((r, i) => {
    const src = SOURCES[i];
    if (r.status === "rejected") {
      failures.push(`${src.name}: ${r.reason.message || r.reason}`);
      return;
    }
    const fresh = r.value.filter((it) => isFresh(it, src.type === "research" ? 45 : 8));
    const take = fresh.slice(0, MAX_PER_SOURCE).map((it) => ({ ...it, source: src.name }));
    (src.type === "research" ? research : news).push(...take);
    console.log(`  ✓ ${src.name}: ${take.length} item(s)`);
  });

  failures.forEach((f) => console.warn(`  ✗ ${f}`));

  if (news.length + research.length === 0) {
    console.error("\nNo sources reachable — refusing to generate an episode with no real data.");
    process.exit(1);
  }

  // Sort newest first; undated items sink to the end.
  const byDate = (a, b) => (b.date || "").localeCompare(a.date || "");
  news.sort(byDate);
  research.sort(byDate);

  const corpus = [...news, ...research].map((it) => `${it.title} ${it.excerpt}`).join("\n");
  const trending = countTerms(corpus);

  const today = new Date().toISOString().slice(0, 10);
  const number = Math.max(0, ...data.episodes.map((e) => e.number || 0)) + 1;

  const segments = [];

  if (news.length) {
    segments.push({
      heading: "Today's headlines",
      text: news.slice(0, 8).map((it) => `From ${it.source}: ${itemText(it)}`).join(" "),
      sources: news.slice(0, 8).map((it) => ({ title: it.title, url: it.link, source: it.source, date: it.date })),
    });
  }

  if (research.length) {
    segments.push({
      heading: "Research radar (peer-reviewed)",
      text: research.slice(0, 5).map((it) => `Published in ${it.source}: ${itemText(it)}`).join(" "),
      sources: research.slice(0, 5).map((it) => ({ title: it.title, url: it.link, source: it.source, date: it.date })),
    });
  }

  if (trending.length) {
    segments.push({
      heading: "Trending terms",
      text:
        `The most frequent AI terms across today's fetched stories: ` +
        trending.map((t) => `${t.term}, mentioned ${t.count} time${t.count === 1 ? "" : "s"}`).join("; ") +
        ". These counts are computed mechanically from the fetched headlines and excerpts.",
      sources: [],
    });
  }

  const episode = {
    id: `ep-${today}`,
    number,
    date: today,
    title: `AI Brief — ${new Date(today + "T00:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`,
    summary: `${news.length} stories from ${new Set(news.map((n) => n.source)).size} publications` +
      (research.length ? ` and ${research.length} peer-reviewed papers` : "") +
      `. All content quoted verbatim from the original sources.`,
    tags: trending.slice(0, 4).map((t) => t.term),
    generated: true,
    generatedAt: new Date().toISOString(),
    sourceFailures: failures,
    segments,
  };

  if (DRY_RUN) {
    console.log("\n— dry run — episode not saved —\n");
    console.log(JSON.stringify(episode, null, 2));
    return;
  }

  // Replace any existing episode for today rather than duplicating it.
  data.episodes = data.episodes.filter((e) => e.id !== episode.id);
  data.episodes.unshift(episode);
  fs.writeFileSync(dataPath, JSON.stringify(data, null, 2) + "\n");

  console.log(`\nSaved episode #${number} (${today}) with ${segments.length} segments → episodes/episodes.json`);
  if (failures.length) {
    console.log(`${failures.length} source(s) failed and were skipped — their stories are absent, not invented.`);
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error("update.js failed:", err);
    process.exit(1);
  });
}

module.exports = { parseFeed, countTerms, stripHtml };
