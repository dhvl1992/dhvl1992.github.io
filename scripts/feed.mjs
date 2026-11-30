// Curiosity Feed builder — runs in GitHub Actions 4× a day (see .github/workflows/feed.yml).
// 1. Read RSS/Atom feeds from reliable sources (free, no login).
// 2. Drop stories already used (feed/seen.json).
// 3. Ask Groq to pick 5 interesting ones and rewrite each in simple English with an "Aha!" line.
// 4. Save feed/feed.json (last 48 hours of runs). If anything fails, the old feed stays untouched.
// No npm packages: Node 20+ has fetch built in.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";

const FEED_FILE = "feed/feed.json";
const SEEN_FILE = "feed/seen.json";
const KEEP_HOURS = 48;          // keep 2 days of runs…
const MAX_RUNS = 8;             // …but at most the latest 8 refreshes (≈ 56 cards), even with many ↻ taps
const PICK = 5;                 // stories per run
const PER_SOURCE = 2;           // newest N candidates from each source
const MAX_CANDIDATES = 40;      // keeps one request under Groq free limit (8,000 tokens/min)
const SUMMARY_CHARS = 420;      // per candidate
const MAX_AGE_DAYS = 7;         // ignore older items (some sources publish weekly)
const MODELS = ["qwen/qwen3.8-27b", "openai/gpt-oss-120b", "openai/gpt-oss-20b"]; // tried in order (qwen handles the story style best; gpt-oss often drops fields)
// Topic mix modelled on Aevy TV (long videos + shorts): weight 3 = shows up about 3× as often as weight 1.
const TOPIC_WEIGHT = {
  AI: 3, Mind: 3, Business: 3, // AI & future of work · psychology & brain glitches · Indian business & consumers
  Money: 2, Society: 2, Tech: 2, Science: 2, Health: 2,
  "Communication & Persuasion": 1, Economics: 1, Wow: 1, Geopolitics: 1, History: 1, Ethics: 1, Math: 1,
};
const TOPICS = Object.keys(TOPIC_WEIGHT);
const NEEDED = 3; // topics to ask for each run (asking for many made the AI stretch labels)
// Sources that reliably cover a topic: when that topic is needed, their stories are always among the candidates
const TOPIC_SOURCES = {
  Math: ["Quanta Magazine"], Ethics: ["Aeon", "Psyche"], Economics: ["Marginal Revolution", "NPR Economy"],
  Tech: ["Ars Technica Tech"], "Communication & Persuasion": ["Psyche", "Greater Good (Berkeley)", "PsyPost"],
  Mind: ["PsyPost", "Psyche", "ScienceDaily Mind & Brain"], Geopolitics: ["Foreign Policy", "BBC World"], History: ["Smithsonian", "JSTOR Daily"],
  AI: ["Hacker News", "TechCrunch AI", "The Verge AI"], Business: ["Inc42", "Finshots", "The Daily Brief (Zerodha)"],
  Society: ["The Conversation", "Psyche", "Aeon"], Health: ["ScienceDaily Health"],
  Science: ["New Scientist", "ScienceDaily"], Wow: ["ScienceDaily Strange & Offbeat", "Atlas Obscura"],
};
const OLD_NAMES = { Communication: "Communication & Persuasion" }; // older stories used these names
const DRY = process.env.DRY_RUN === "1"; // DRY_RUN=1 → print candidates, don't call AI or write files

// Reliable sources with public RSS. A broken one is skipped and logged, never fatal.
const SOURCES = [
  { name: "The Conversation", url: "https://theconversation.com/global/articles.atom" },
  { name: "Quanta Magazine", url: "https://www.quantamagazine.org/feed/" },
  { name: "ScienceDaily", url: "https://www.sciencedaily.com/rss/top/science.xml" },
  { name: "Smithsonian", url: "https://www.smithsonianmag.com/rss/latest_articles/" },
  { name: "Atlas Obscura", url: "https://www.atlasobscura.com/feeds/latest" },
  { name: "Our World in Data", url: "https://ourworldindata.org/atom.xml" },
  { name: "NASA", url: "https://www.nasa.gov/feed/" },
  { name: "MIT Technology Review", url: "https://www.technologyreview.com/feed/" },
  { name: "Ars Technica", url: "https://feeds.arstechnica.com/arstechnica/science" },
  { name: "PsyPost", url: "https://www.psypost.org/feed/" },
  { name: "BBC Business", url: "https://feeds.bbci.co.uk/news/business/rss.xml" },
  { name: "BBC Science", url: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml" },
  { name: "NPR Economy", url: "https://feeds.npr.org/1017/rss.xml" },
  { name: "JSTOR Daily", url: "https://daily.jstor.org/feed/" },
  { name: "Nautilus", url: "https://nautil.us/feed/" },
  { name: "Big Think", url: "https://bigthink.com/feed/" },
  // geopolitics explainers
  { name: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  { name: "Foreign Policy", url: "https://foreignpolicy.com/feed/" },
  // communication / how to talk better
  { name: "Psyche", url: "https://psyche.co/feed" },
  { name: "Harvard Business Review", url: "https://feeds.hbr.org/harvardbusiness" },
  { name: "Greater Good (Berkeley)", url: "https://greatergood.berkeley.edu/site/rss/articles" },
  // economics, game theory, ethics, computers (Quanta covers math, Psyche + PsyPost cover psychology)
  { name: "Marginal Revolution", url: "https://marginalrevolution.com/feed" },
  { name: "Aeon", url: "https://aeon.co/feed.rss" },
  { name: "Ars Technica Tech", url: "https://feeds.arstechnica.com/arstechnica/technology-lab" },
  // Indian explainers (the Aevy TV / Zero1 kind of story: Indian business, money, why things happen)
  { name: "Finshots", url: "https://finshots.in/rss/" },
  { name: "The Daily Brief (Zerodha)", url: "https://thedailybrief.zerodha.com/feed" },
  { name: "Indian Express Explained Economics", url: "https://feeds.feedburner.com/indianexpress/vqnaEQzoiIy" },
  // Aevy-style additions: AI wow + builder stories, studies, weird science, Indian startups
  { name: "Hacker News", url: "https://hnrss.org/best", titleOnly: true }, // top-voted links; RSS text is only metadata
  { name: "TechCrunch AI", url: "https://techcrunch.com/category/artificial-intelligence/feed/" },
  { name: "The Verge AI", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml" },
  { name: "Inc42", url: "https://inc42.com/feed/" },
  { name: "New Scientist", url: "https://www.newscientist.com/feed/home/" },
  { name: "ScienceDaily Strange & Offbeat", url: "https://www.sciencedaily.com/rss/strange_offbeat.xml" },
  { name: "ScienceDaily Mind & Brain", url: "https://www.sciencedaily.com/rss/mind_brain.xml" },
  { name: "ScienceDaily Health", url: "https://www.sciencedaily.com/rss/top/health.xml" },
  // "Try this" card: websites and apps people built (never used as stories)
  { name: "Show HN", url: "https://hnrss.org/show?points=60", tool: true, titleOnly: true },
  { name: "Product Hunt", url: "https://www.producthunt.com/feed", tool: true },
];
// Always offered to the AI, whatever topics are needed (you like Indian stories most)
const INDIA_SOURCES = ["Finshots", "The Daily Brief (Zerodha)", "Indian Express Explained Economics"];
// (Indian Express Everyday Explainers + Sci-Tech feeds block GitHub with 403, so they are not used)

// ---------- small helpers ----------
const log = (...a) => console.log(...a);
const sha = (s) => createHash("sha1").update(s).digest("hex").slice(0, 12);
async function readJson(file, fallback) { try { return JSON.parse(await readFile(file, "utf8")); } catch { return fallback; } }

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“" };
function decode(s) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
}
function text(s) { // HTML → plain text
  return decode(decode(s || "")) // some feeds escape HTML twice
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function safeDate(d) { const t = Date.parse(d); return Number.isFinite(t) ? new Date(t).toISOString() : null; }
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}>`, "i")); return m ? m[1] : ""; };

// Parse RSS <item> and Atom <entry> without a library
export function parseFeed(xml, sourceName) {
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) || xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
  return blocks.map((b) => {
    let link = text(tag(b, "link"));
    if (!link) { // Atom: <link rel="alternate" href="..."/>
      const m = b.match(/<link\b[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i) || b.match(/<link\b[^>]*href=["']([^"']+)["']/i);
      link = m ? decode(m[1]) : "";
    }
    const summary = text(tag(b, "description") || tag(b, "summary") || tag(b, "content:encoded") || tag(b, "content"));
    const date = text(tag(b, "pubDate") || tag(b, "published") || tag(b, "updated") || tag(b, "dc:date"));
    return { source: sourceName, title: text(tag(b, "title")), url: link.trim(), summary, published: safeDate(date) };
  }).filter((x) => x.title && /^https?:\/\//.test(x.url));
}

async function fetchSource(src) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(src.url, { signal: ctrl.signal, headers: { "User-Agent": "CuriosityFeed/1.0 (+https://dhvl1992.github.io)", Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" } });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const items = parseFeed(await res.text(), src.name).map((it) => ({ ...it, tool: !!src.tool, titleOnly: !!src.titleOnly,
      summary: src.titleOnly ? it.title : it.summary })); // title-only feeds: RSS text is just "points / comments"
    log(`  ✓ ${src.name}: ${items.length} items`);
    return items;
  } catch (e) {
    log(`  ✗ ${src.name}: ${e.message}`);
    return [];
  } finally { clearTimeout(t); }
}

// ---------- article text (for pass 2) ----------
const ARTICLE_CHARS = 2400;
export function articleText(html) {
  const main = (html.match(/<article\b[\s\S]*?<\/article>/i) || [html])[0];
  const paras = [...main.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => text(m[1]))
    .filter((p) => p.length > 60 && !/cookie|subscribe|newsletter|sign up|all rights reserved|©/i.test(p));
  return paras.join("\n").slice(0, ARTICLE_CHARS);
}
async function fetchArticle(c) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(c.url, { signal: ctrl.signal, headers: { "User-Agent": "Mozilla/5.0 (CuriosityFeed; +https://dhvl1992.github.io)", Accept: "text/html,application/xhtml+xml" } });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const body = articleText(await res.text());
    if (body.length < 500) throw new Error(`only ${body.length} chars`);
    log(`  ✓ article ${c.source}: ${body.length} chars`);
    return body;
  } catch (e) {
    if (c.titleOnly) { log(`  ✗ article ${c.source}: ${e.message} — dropped (no facts without the article)`); return null; }
    log(`  ✗ article ${c.source}: ${e.message} — using RSS summary`);
    return c.summary.slice(0, ARTICLE_CHARS);
  } finally { clearTimeout(t); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- AI ----------
// Pass 1 — choose. Small, cheap: only ids and topics come back.
const PICK_PROMPT = `You pick stories for a "Curiosity Feed" for a busy teacher in India who loves learning.
From the numbered candidates, choose exactly ${PICK} STORIES and 1 RABBIT HOLE.
CHOOSE stories that are surprising, useful or fun (a real "Aha!"), not routine news.
TASTE: the reader loves Aevy TV and Zero1 by Zerodha: Indian business case studies, why a company or idea won or failed,
how money really works for ordinary Indians, and the psychology behind people's choices.
- Prefer "why / how" stories (a puzzle with an answer) over "what happened today" reports.
- At least 2 stories about India, Indian companies or Indian money, if any candidate fits.
- Use ${PICK} different topics from: ${TOPICS.join(", ")}. Prefer the "topics needed" listed below.
- At least one Money or Business story if any candidate fits. At least 3 different sources.
Topic meanings: Mind = psychology, habits, brain, why people think and feel as they do.
Communication & Persuasion = how PEOPLE talk, listen, persuade, influence, write or handle each other (never computer networks or telecom).
Economics = microeconomics and game theory: incentives, how people and firms make choices, prices, competition, strategy.
Ethics = right and wrong, moral dilemmas, fairness, what we owe each other. Math = mathematical ideas, puzzles, proofs, patterns.
Tech = how computers, software, the internet and chips work (not AI; that is AI). Geopolitics = why countries act as they do: trade, borders, resources, alliances, power.
Money = personal money, savings, prices in daily life, jobs. Business = companies, startups, brands, how industries and consumers work.
Society = how people live: loneliness, cities, culture, migration, education, trends in Indian life. Health = the body, food, sleep, medicine.
AI = what AI can do now, AI tools, people who built something with AI, AI and jobs. Wow = surprising facts and strange-but-true science.
Give each story its TRUE topic. If no candidate truly fits a needed topic, skip that topic — never force a label.
Label honestly: physics, space, biology, the human body, medicine = Science (not Math, not Tech). Math only if the story is about a mathematical idea.
Ethics only if the article itself discusses a moral question; a crime or scam report is not Ethics.
SKIP: election fights, party politics, crime, war casualties, deaths, celebrity gossip, sales/deals, product launches, gadget reviews.
Math, Tech and Economics stories are welcome when the core idea can be explained simply; skip ones that need heavy jargon.
RABBIT HOLE: one more candidate (not one of the stories) that opens a deeper question worth exploring.
TRY THIS: from the separate "T" list (websites and apps people made), pick the ONE most fun or useful thing a curious
non-programmer could open and try today. Skip developer-only tools, libraries, frameworks and paid-only products. If none fits, use null.
Reply with JSON only: {"stories":[{"id":<number>,"topic":""}],"rabbit":{"id":<number>,"topic":""},"try":{"id":"T<number>"}}`;

// Pass 2 — write from the real article text.
const WRITE_PROMPT = `You write cards for a "Curiosity Feed" for a busy teacher in India. You get the text of each chosen article.

Write a card for EVERY story you are given (all of them), plus the rabbit hole.
For each STORY write:
- "headline": max 10 words, a curious hook. A "Why…" or "How…" question is welcome. No clickbait, no exaggeration.
- "body": a LIST of 7 short sentences told as a STORY, not a report (the Aevy TV / Zero1 style):
  start with the puzzle or problem, then let each beat follow from the last with "but" or "so" (cause and effect),
  never a flat "and then…" list. End with why it worked, failed or matters.
  Each sentence 10–15 words. Simple English a 12-year-old understands. Explain hard words in a few words.
  If the article text is short, write only 4 sentences. Never pad with general statements.
- "aha": ONE sentence, max 25 words. It must say something the headline does NOT: the lesson (for business, money or life), a flipped expectation ("You'd think X, but Y"), a hidden link, or what it means for daily life.
  VARY the style across cards: a lesson, a flipped expectation, a hidden link, a "so what" for daily life, or a striking detail.
  Use "You'd think…" at most once per run.
  The aha must be TRUE to the article: no comparisons, numbers or claims ("more than", "despite high pay", "cotton dominates") unless the article says them.
   BAD aha: "Shipwrecks have long been a battlefield where treasure drives competition." (only repeats)
   GOOD aha: "Old shipwrecks were not just lost treasure. They started the legal fights that still decide who owns the sea floor."
- "emoji": one fitting emoji. Keep the "id" and "topic" you were given.

For the RABBIT HOLE write:
- "title": max 10 words, a curious question or idea that comes straight from the article (no new subjects).
- "body": a LIST of 4 short sentences (max 15 words each): what the article says and why it is worth digging into.
- "dig": exactly 3 short follow-up questions (max 10 words each) a curious person would search next.

For TRY THIS (if given) write:
- "name": the website or app name. "emoji": one fitting emoji.
- "what": a LIST of 2–3 short sentences: what it is and what you can do with it.
- "why": ONE sentence: why it is fun or useful to try.
  If you only get a title (no page text), describe ONLY what the title says, in 2 sentences. Never guess features.

STRICT FACT RULE: every fact must come from that article's text. Do not add numbers, times, speeds, names, dates, causes,
"experts say" lines, or background facts that are not in the text. Write in your own words; never copy sentences.

Reply with JSON only:
{"stories":[{"id":<number>,"topic":"","emoji":"","headline":"","body":["",""],"aha":""}],
 "rabbit":{"id":<number>,"topic":"","emoji":"","title":"","body":["",""],"dig":["","",""]},
 "try":{"id":"T<number>","name":"","emoji":"","what":["",""],"why":""}}`;

const GROQ_URL = process.env.GROQ_URL || "https://api.groq.com/openai/v1/chat/completions"; // override only for tests
async function askGroq(model, system, user) {
  const body = { model, temperature: 0.5, max_tokens: 3500, response_format: { type: "json_object" },
    // "thinking" models: think briefly, so the answer still fits in the budget
    ...(/gpt-oss/.test(model) ? { reasoning_effort: "low" } : /qwen/.test(model) ? { reasoning_effort: "none" } : {}),
    messages: [{ role: "system", content: system }, { role: "user", content: user }] };
  let res = await fetch(GROQ_URL, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + process.env.GROQ_API_KEY }, body: JSON.stringify(body) });
  if (res.status === 400) { // some models reject JSON mode or thinking settings — retry without them
    log("  400:", (await res.text()).slice(0, 160));
    delete body.response_format; delete body.reasoning_effort;
    res = await fetch(GROQ_URL, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + process.env.GROQ_API_KEY }, body: JSON.stringify(body) });
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  const out = json.choices?.[0]?.message?.content || "";
  log(`  reply: ${out.length} chars, tokens used: ${json.usage?.total_tokens ?? "?"}`);
  return firstJson(out);
}

// Take the FIRST complete {...} in the reply (models sometimes add text or a second object after it)
export function firstJson(out) {
  const start = out.indexOf("{");
  if (start < 0) throw new Error("no JSON in reply");
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < out.length; i++) {
    const ch = out[i];
    if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return JSON.parse(out.slice(start, i + 1));
  }
  throw new Error("unfinished JSON in reply");
}
const toIdx = (id) => parseInt(String(id ?? "").replace(/[^0-9]/g, ""), 10); // accepts 3, "3", "#3"
const words = (s) => String(s || "").trim().split(/\s+/).filter(Boolean).length;
export function validate(stories, candidates) {
  const used = new Set();
  const ok = [];
  for (const s of stories) {
    if (Array.isArray(s.body)) s.body = s.body.map((x) => String(x).trim()).filter(Boolean).join(" ");
    const idx = toIdx(s.id), c = candidates[idx];
    const why = !c ? `unknown id ${JSON.stringify(s.id)}` : used.has(idx) ? "duplicate"
      : !s.headline || !s.body || !s.aha ? "missing headline/body/aha"
      : words(s.body) < 30 || words(s.body) > 140 ? `body has ${words(s.body)} words` : ""; // keeps the 30–40 s read time
    if (why) { log(`    rejected: ${why} — ${String(s.headline || "").slice(0, 50)} (keys: ${Object.keys(s).join(",")})`); continue; }
    used.add(idx);
    ok.push({
      id: sha(c.url),
      topic: fixTopic(s.topic),
      emoji: String(s.emoji || "✨").slice(0, 4),
      headline: String(s.headline).trim(),
      body: String(s.body).trim(),
      aha: String(s.aha).trim(),
      source: c.source, url: c.url, published: c.published,
      readSec: Math.max(20, Math.round(((words(s.body) + words(s.aha) + words(s.headline)) / 200) * 60)),
    });
  }
  return ok.slice(0, PICK);
}

// AI sometimes shortens or re-cases a topic ("Persuasion", "math") → map it back to the real name
export function fixTopic(t) {
  const k = String(t || "").trim().toLowerCase();
  return TOPICS.find((x) => x.toLowerCase() === k)
    || TOPICS.find((x) => x.toLowerCase().split(" & ").includes(k))
    || OLD_NAMES[Object.keys(OLD_NAMES).find((o) => o.toLowerCase() === k)]
    || "Wow";
}
const wikiSearch = (q) => "https://en.wikipedia.org/w/index.php?search=" + encodeURIComponent(q);
export function validateRabbit(r, candidates) {
  const c = r && candidates[toIdx(r.id)];
  if (r && Array.isArray(r.body)) r.body = r.body.join(" ");
  if (!c || !r.title || !r.body || !Array.isArray(r.dig)) return null;
  const dig = r.dig.map((q) => String(q || "").trim()).filter(Boolean).slice(0, 3);
  if (dig.length < 2 || words(r.body) < 25 || words(r.body) > 110) return null;
  return {
    id: sha("rabbit:" + c.url),
    topic: fixTopic(r.topic),
    emoji: String(r.emoji || "🕳️").slice(0, 4),
    title: String(r.title).trim(), body: String(r.body).trim(),
    dig: dig.map((q) => ({ q, url: wikiSearch(q) })), // real search links, never AI-made URLs
    source: c.source, url: c.url,
  };
}

export function validateTry(t, tools) {
  const c = t && tools[toIdx(t.id)];
  if (t && Array.isArray(t.what)) t.what = t.what.map((x) => String(x).trim()).filter(Boolean).join(" ");
  if (!c || !t.name || !t.what || !t.why || words(t.what) < 12 || words(t.what) > 80) return null;
  return { id: sha("try:" + c.url), name: String(t.name).trim().slice(0, 60), emoji: String(t.emoji || "🌐").slice(0, 4),
    what: String(t.what).trim(), why: String(t.why).trim(), url: c.url, source: c.source };
}

// ---------- main ----------
export async function main() {
  // Safety lock: skip if the feed was updated recently (stops double taps / two devices wasting a run)
  const gapH = Number(process.env.MIN_GAP_HOURS || 0);
  if (gapH > 0) {
    const prev = await readJson(FEED_FILE, {});
    const age = (Date.now() - Date.parse(prev.updated || 0)) / 3600e3;
    if (age < gapH) { log(`Feed is only ${age.toFixed(1)} h old (lock: ${gapH} h) — nothing to do.`); return; }
  }
  const seenList = await readJson(SEEN_FILE, []);
  const seen = new Set(seenList);
  log("Reading sources…");
  const all = (await Promise.all(SOURCES.map(fetchSource))).flat();

  const cutoff = Date.now() - MAX_AGE_DAYS * 86400e3;
  const bySource = {}, toolsBySource = {};
  for (const it of all) {
    if (seen.has(sha(it.url))) continue;
    if (it.published && Date.parse(it.published) < cutoff) continue;
    if (!it.titleOnly && it.summary.length < 80) continue; // not enough facts to write from safely
    if (it.tool) { (toolsBySource[it.source] ||= []).push(it); continue; } // "Try this" pool, not stories
    (bySource[it.source] ||= []).push(it);
  }
  // Topic balance: which topics showed up least in the last 2 days → ask for those first
  const old = await readJson(FEED_FILE, { runs: [] });
  const count = Object.fromEntries(TOPICS.map((t) => [t, 0]));
  (old.runs || []).forEach((r) => (r.stories || []).forEach((st) => { const t = OLD_NAMES[st.topic] || st.topic; if (t in count) count[t]++; }));
  const needed = TOPICS.slice().sort(() => Math.random() - 0.5) // shuffle first so ties don't always favour the same topic
    .sort((a, b) => count[a] / TOPIC_WEIGHT[a] - count[b] / TOPIC_WEIGHT[b]).slice(0, NEEDED); // weighted: heavy topics come back sooner
  log("Topics needed most:", needed.join(", "));
  // Candidates: newest few from every source. Sources that suit the needed topics always get in;
  // the rest are shuffled so no source always wins. Final order shuffled too.
  const newest = (list) => list.sort((a, b) => Date.parse(b.published || 0) - Date.parse(a.published || 0)).slice(0, PER_SOURCE);
  const sure = new Set([...INDIA_SOURCES, ...needed.flatMap((t) => TOPIC_SOURCES[t] || [])]);
  const first = [...sure].flatMap((name) => newest(bySource[name] || []));
  const rest = Object.keys(bySource).filter((n) => !sure.has(n)).flatMap((n) => newest(bySource[n])).sort(() => Math.random() - 0.5);
  const candidates = [...first, ...rest].slice(0, MAX_CANDIDATES).sort(() => Math.random() - 0.5);
  log(`Candidates: ${candidates.length} from ${Object.keys(bySource).length} sources`);
  const tools = Object.values(toolsBySource).flatMap((l) => l.slice(0, 4)).slice(0, 8); // newest 4 per tool source
  log(`Try-this candidates: ${tools.length}`);
  if (DRY) { candidates.forEach((c, i) => log(`#${i} [${c.source}] ${c.title}`)); return; }
  if (candidates.length < PICK) { log("Not enough new stories — keeping the old feed."); return; }
  if (!process.env.GROQ_API_KEY) throw new Error("GROQ_API_KEY secret is missing");

  const listText = candidates.map((c, i) => `#${i} [${c.source}] ${c.title}\n${c.summary.slice(0, SUMMARY_CHARS)}`).join("\n\n")
    + (tools.length ? "\n\nT list (websites and apps for TRY THIS):\n" + tools.map((c, i) => `T${i} [${c.source}] ${c.title}${c.titleOnly ? "" : " — " + c.summary.slice(0, 160)}`).join("\n") : "");
  const pickSystem = PICK_PROMPT + `\n\nTopics needed most right now: ${needed.join(", ")}.`;

  // Try models in order. For each: pass 1 pick → read articles → pass 2 write.
  let stories = [], rabbit = null, tryThis = null, articles = {};
  for (const model of MODELS) {
    try {
      log("Pass 1 (pick) with", model);
      const pick = await askGroq(model, pickSystem, listText);
      const chosen = (pick.stories || []).map((x) => ({ idx: toIdx(x.id), topic: x.topic })).filter((x) => candidates[x.idx]).slice(0, PICK + 1);
      const rIdx = toIdx(pick.rabbit?.id);
      log(`  picked ${chosen.length} stories${candidates[rIdx] ? " + rabbit hole" : ""}`);
      if (chosen.length < 3) continue;

      log("Reading articles…");
      const want = [...chosen.map((x) => x.idx), ...(candidates[rIdx] ? [rIdx] : [])];
      for (const i of want) if (!(i in articles)) articles[i] = await fetchArticle(candidates[i]);
      const usable = chosen.filter((x) => articles[x.idx]); // title-only stories whose article could not be read are dropped
      if (usable.length < 3) { log("  too few readable articles"); continue; }
      const tIdx = toIdx(pick.try?.id), tool = tools[tIdx];
      const toolText = tool ? (await fetchArticle({ ...tool, titleOnly: false }))?.slice(0, 1200) : null;

      const writeUser = usable.map((x) => `STORY id ${x.idx} · topic ${x.topic} · [${candidates[x.idx].source}] ${candidates[x.idx].title}\n${articles[x.idx]}`).join("\n\n---\n\n")
        + (candidates[rIdx] && articles[rIdx] ? `\n\n---\n\nRABBIT HOLE id ${rIdx} · topic ${pick.rabbit.topic} · [${candidates[rIdx].source}] ${candidates[rIdx].title}\n${articles[rIdx]}` : "")
        + (tool ? `\n\n---\n\nTRY THIS id T${tIdx} · [${tool.source}] ${tool.title}\n${tool.titleOnly ? "" : tool.summary.slice(0, 300) + "\n"}${toolText || ""}` : "");
      log("  waiting 65 s (Groq free limit: tokens per minute)…");
      await sleep(Number(process.env.FEED_WAIT_MS ?? 65000));
      log("Pass 2 (write) with", model);
      const out = await askGroq(model, WRITE_PROMPT, writeUser);
      if (!Array.isArray(out.stories)) log("    reply keys:", Object.keys(out).join(", "));
      stories = validate(out.stories || [], candidates);
      rabbit = validateRabbit(out.rabbit, candidates);
      tryThis = validateTry(out.try, tools);
      log(`  got ${stories.length} good stories, rabbit hole: ${rabbit ? "yes" : "no"}, try this: ${tryThis ? "yes" : "no"}`);
      if (stories.length >= 3) break; // 3+ is a usable run; else try the next model
    } catch (e) { log("  failed:", e.message); await sleep(Number(process.env.FEED_WAIT_MS ?? 30000)); }
  }
  if (stories.length < 3) { log("AI did not give usable stories — keeping the old feed."); process.exitCode = 0; return; }

  const feed = await readJson(FEED_FILE, { runs: [] });
  const now = new Date().toISOString();
  const keepFrom = Date.now() - KEEP_HOURS * 3600e3;
  feed.runs = [{ at: now, stories, ...(rabbit ? { rabbit } : {}), ...(tryThis ? { try: tryThis } : {}) }, ...(feed.runs || []).filter((r) => Date.parse(r.at) >= keepFrom)].slice(0, MAX_RUNS);
  feed.updated = now;
  await mkdir("feed", { recursive: true });
  await writeFile(FEED_FILE, JSON.stringify(feed, null, 1));
  const newSeen = [...stories.map((s) => s.id), ...(tryThis ? [sha(tryThis.url)] : []), ...seenList].slice(0, 2000); // remember used stories
  await writeFile(SEEN_FILE, JSON.stringify(newSeen));
  log(`Saved ${stories.length} stories. Feed now has ${feed.runs.reduce((n, r) => n + r.stories.length, 0)} stories in ${feed.runs.length} runs.`);
  stories.forEach((s) => log(`  [${s.topic}] ${s.headline} — ${s.source}`));
  if (rabbit) log(`  🕳️ [${rabbit.topic}] ${rabbit.title} — ${rabbit.source}`);
  if (tryThis) log(`  🌐 Try this: ${tryThis.name} — ${tryThis.url}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
