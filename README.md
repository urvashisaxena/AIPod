# 🎙️ The AI Brief

A Morning Brew–style **daily podcast website on AI and its trends**, running entirely
on your own machine. Each episode is a short audio briefing — AI headlines, newly
published peer-reviewed research, and trending AI terms — read aloud in your browser.

## Quick start

```bash
# 1. Serve the site (any static server works)
python3 -m http.server 8080
# then open http://localhost:8080

# 2. Generate today's episode from live sources (requires Node 18+)
node scripts/update.js
# refresh the page and hit ▶
```

No build step, no dependencies, no accounts, no tracking.

## How it stays honest — the no-hallucination policy

Your briefing is only useful if it's true, so episode generation is deliberately
mechanical:

- **Verbatim only.** Episodes contain the exact headlines, excerpts, links, and
  publication dates fetched from the source feeds. No model rewrites, summarizes,
  or extrapolates anything.
- **Credible sources only.** News comes from established AI publications and
  official research-lab blogs; research comes **exclusively from peer-reviewed
  venues** (JMLR, Nature Machine Intelligence). Preprint servers like arXiv are
  deliberately excluded because they are not peer reviewed. The full list with
  rationale is in [SOURCES.md](SOURCES.md).
- **Absence over invention.** If a feed is unreachable, its stories are simply
  missing and the failure is recorded in the episode's `sourceFailures` field.
  If *no* source is reachable, the script refuses to generate an episode at all.
- **Traceable.** Every story in a generated episode links back to the original
  article — check any claim yourself in one click.
- **Trending terms are counts, not opinions.** The "Trending terms" segment is a
  case-insensitive frequency count of a fixed AI glossary across the day's
  fetched text. Pure arithmetic, no interpretation.

## Daily use

Run `node scripts/update.js` each morning (or add it to cron / a scheduled task):

```
0 7 * * *  cd /path/to/AIPod && node scripts/update.js
```

Options:

- `--dry-run` — print the episode without saving it
- `--max-per-source N` — items to take per feed (default 3)

Re-running on the same day replaces that day's episode instead of duplicating it.

## The player

The site reads episodes aloud with your browser's built-in speech synthesis
(Web Speech API) — no audio files or API keys needed. Controls: play/pause,
segment skip (⏮ ⏭), playback speed, and a progress bar. The transcript of every
episode is readable under "Read the briefing", with the currently spoken segment
highlighted and all source links listed.

## Project layout

```
index.html              the site
styles.css              Morning Brew–inspired styling (light + dark mode)
app.js                  episode feed rendering + text-to-speech player
episodes/episodes.json  all episodes (newest first)
scripts/update.js       episode generator — fetches sources, builds today's brief
SOURCES.md              the source list and credibility policy
```
