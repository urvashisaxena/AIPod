# Sources & Credibility Policy

Every generated episode of The AI Brief draws **only** from the feeds below.
Content is quoted verbatim (headline, excerpt, link, date) — never paraphrased,
summarized by a model, or invented. If a feed fails, its stories are absent, and
the failure is recorded in the episode's `sourceFailures` field.

## AI publications (established tech press)

| Source | Feed |
|---|---|
| MIT Technology Review — AI | https://www.technologyreview.com/topic/artificial-intelligence/feed |
| The Verge — AI | https://www.theverge.com/rss/ai-artificial-intelligence/index.xml |
| Ars Technica — AI | https://arstechnica.com/ai/feed/ |
| VentureBeat — AI | https://venturebeat.com/category/ai/feed/ |
| Wired — AI | https://www.wired.com/feed/tag/ai/latest/rss |

These are long-established publications with professional editorial standards,
used here for industry news, product launches, and trend coverage.

## Official research-lab & institute blogs (primary sources)

| Source | Feed |
|---|---|
| Google AI Blog | https://blog.google/technology/ai/rss/ |
| OpenAI News | https://openai.com/news/rss.xml |
| Anthropic News | https://www.anthropic.com/rss.xml |
| Google DeepMind Blog | https://deepmind.google/blog/rss.xml |
| Microsoft Research Blog | https://www.microsoft.com/en-us/research/feed/ |
| Berkeley AI Research (BAIR) | https://bair.berkeley.edu/blog/feed.xml |
| Stanford HAI | https://hai.stanford.edu/rss.xml |

First-party announcements straight from the organizations doing the work — the
most direct source available for model releases and lab research news. (Note:
lab blogs are authoritative about *their own* work but are not neutral about it.)

## Peer-reviewed research venues — research segment ONLY

| Source | Feed |
|---|---|
| Journal of Machine Learning Research (JMLR) | https://jmlr.org/jmlr.xml |
| Nature Machine Intelligence | https://www.nature.com/natmachintell.rss |
| Nature — Machine Learning subject feed | https://www.nature.com/subjects/machine-learning.rss |

The "Research radar" segment uses **only these peer-reviewed venues**. Preprint
servers (arXiv, bioRxiv, SSRN) are deliberately **excluded** — preprints are
valuable but have not passed peer review, and this podcast's research segment
promises reviewed work only.

## Trending terms methodology

The "Trending terms" segment counts case-insensitive whole-word occurrences of a
fixed glossary of AI terms (defined in `scripts/update.js`) across the day's
fetched headlines and excerpts. The output states each term's raw count. This is
pure arithmetic over fetched text — no ranking model, no interpretation.

## Changing the source list

Edit the `SOURCES` array in `scripts/update.js`. Keep the policy: `research`
type is reserved for peer-reviewed venues, and any addition should be a source
you'd trust enough to cite.
