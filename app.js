/* The AI Brief — episode feed + text-to-speech podcast player */

const state = {
  episodes: [],
  current: null,      // { episode, segIndex }
  playing: false,
  rate: 1,
};

const $ = (sel, root = document) => root.querySelector(sel);

const els = {
  list: $("#episode-list"),
  count: $("#episode-count"),
  player: $("#player"),
  playerTitle: $("#player-title"),
  toggle: $("#player-toggle"),
  back: $("#player-back"),
  fwd: $("#player-fwd"),
  stop: $("#player-stop"),
  rate: $("#player-rate"),
  bar: $("#player-bar"),
  playLatest: $("#play-latest"),
  themeToggle: $("#theme-toggle"),
};

/* ————— Theme ————— */
function initTheme() {
  const saved = localStorage.getItem("aibrief-theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = saved || (prefersDark ? "dark" : "light");
  document.documentElement.dataset.theme = theme;
  els.themeToggle.textContent = theme === "dark" ? "☀️" : "🌙";
}
els.themeToggle.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("aibrief-theme", next);
  els.themeToggle.textContent = next === "dark" ? "☀️" : "🌙";
});

/* ————— Load + render episodes ————— */
async function loadEpisodes() {
  try {
    const res = await fetch("episodes/episodes.json", { cache: "no-store" });
    const data = await res.json();
    state.episodes = data.episodes.sort((a, b) => b.date.localeCompare(a.date));
    renderFeed();
  } catch (err) {
    els.list.innerHTML =
      "<p class='loading'>Couldn't load episodes. Serve this folder over HTTP " +
      "(e.g. <code>python3 -m http.server 8080</code>) rather than opening the file directly.</p>";
    console.error(err);
  }
}

function formatDate(iso) {
  return new Date(iso + "T00:00:00").toLocaleDateString(undefined, {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
}

function renderFeed() {
  els.list.innerHTML = "";
  els.count.textContent = `${state.episodes.length} episode${state.episodes.length === 1 ? "" : "s"}`;
  const tpl = $("#episode-card-tpl");

  state.episodes.forEach((ep) => {
    const card = tpl.content.cloneNode(true);
    $(".episode-date", card).textContent = `Episode ${ep.number} · ${formatDate(ep.date)}`;
    $(".episode-title", card).textContent = ep.title;
    $(".episode-summary", card).textContent = ep.summary;

    const tags = $(".episode-tags", card);
    (ep.tags || []).forEach((t) => {
      const span = document.createElement("span");
      span.className = "tag";
      span.textContent = t;
      tags.appendChild(span);
    });

    const body = $(".transcript-body", card);
    ep.segments.forEach((seg, i) => {
      const h = document.createElement("h5");
      h.textContent = seg.heading;
      const p = document.createElement("p");
      p.textContent = seg.text;
      p.dataset.ep = ep.id;
      p.dataset.seg = i;
      body.appendChild(h);
      body.appendChild(p);

      if (seg.sources && seg.sources.length) {
        const ul = document.createElement("ul");
        ul.className = "source-list";
        seg.sources.forEach((s) => {
          const li = document.createElement("li");
          const a = document.createElement("a");
          a.href = s.url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.textContent = s.title;
          li.appendChild(a);
          const meta = document.createElement("span");
          meta.className = "source-meta";
          meta.textContent = ` — ${s.source}${s.date ? ", " + s.date.slice(0, 10) : ""}`;
          li.appendChild(meta);
          ul.appendChild(li);
        });
        body.appendChild(ul);
      }
    });

    $(".episode-play", card).addEventListener("click", () => playEpisode(ep));
    els.list.appendChild(card);
  });
}

/* ————— TTS player ————— */
const synth = window.speechSynthesis;

function pickVoice() {
  const voices = synth.getVoices();
  return (
    voices.find((v) => /en[-_]US/i.test(v.lang) && /Google|Natural|Premium/i.test(v.name)) ||
    voices.find((v) => /^en/i.test(v.lang)) ||
    voices[0] ||
    null
  );
}

function segmentScript(ep, i) {
  const seg = ep.segments[i];
  const intro = i === 0 ? `${ep.title}. ` : "";
  return `${intro}${seg.heading}. ${seg.text}`;
}

function playEpisode(ep, segIndex = 0) {
  synth.cancel();
  state.current = { episode: ep, segIndex };
  state.playing = true;
  els.player.classList.remove("hidden");
  els.playerTitle.textContent = `Ep. ${ep.number} — ${ep.title}`;
  speakSegment();
}

function speakSegment() {
  const cur = state.current;
  if (!cur) return;
  const { episode, segIndex } = cur;

  if (segIndex >= episode.segments.length) {
    stopPlayback();
    return;
  }

  const u = new SpeechSynthesisUtterance(segmentScript(episode, segIndex));
  const voice = pickVoice();
  if (voice) u.voice = voice;
  u.rate = state.rate;
  u.onend = () => {
    if (!state.current || !state.playing) return;
    state.current.segIndex += 1;
    updateUI();
    speakSegment();
  };
  synth.speak(u);
  updateUI();
}

function stopPlayback() {
  synth.cancel();
  state.playing = false;
  state.current = null;
  els.player.classList.add("hidden");
  updateUI();
}

function updateUI() {
  els.toggle.textContent = state.playing ? "⏸" : "▶";
  document.querySelectorAll(".transcript-body .seg-active")
    .forEach((n) => n.classList.remove("seg-active"));

  if (state.current) {
    const { episode, segIndex } = state.current;
    const pct = Math.min(100, (segIndex / episode.segments.length) * 100);
    els.bar.style.width = pct + "%";
    const active = document.querySelector(
      `.transcript-body p[data-ep="${episode.id}"][data-seg="${segIndex}"]`
    );
    if (active) active.classList.add("seg-active");
  } else {
    els.bar.style.width = "0%";
  }
}

els.toggle.addEventListener("click", () => {
  if (!state.current) return;
  if (state.playing) {
    synth.pause();
    state.playing = false;
  } else {
    if (synth.paused) synth.resume();
    else speakSegment();
    state.playing = true;
  }
  updateUI();
});

els.back.addEventListener("click", () => {
  if (!state.current) return;
  state.current.segIndex = Math.max(0, state.current.segIndex - 1);
  synth.cancel();
  state.playing = true;
  speakSegment();
});

els.fwd.addEventListener("click", () => {
  if (!state.current) return;
  state.current.segIndex += 1;
  synth.cancel();
  state.playing = true;
  speakSegment();
});

els.stop.addEventListener("click", stopPlayback);

els.rate.addEventListener("change", () => {
  state.rate = parseFloat(els.rate.value);
  // Restart current segment at the new speed
  if (state.current && state.playing) {
    synth.cancel();
    speakSegment();
  }
});

els.playLatest.addEventListener("click", () => {
  if (state.episodes.length) {
    playEpisode(state.episodes[0]);
    document.getElementById("episodes").scrollIntoView({ behavior: "smooth" });
  }
});

/* Some browsers load voices asynchronously */
if (synth) synth.onvoiceschanged = () => {};

initTheme();
loadEpisodes();
