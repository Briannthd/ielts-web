// ================= helpers =================
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let SETTINGS = { ...DEFAULT_SETTINGS };

function toast(msg, ms = 2500) {
  const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.add("hidden"), ms);
}

// ================= text to speech =================
let VOICES = [];
function loadVoices() {
  VOICES = speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
  const sel = $("#setVoice"); if (!sel) return;
  sel.innerHTML = '<option value="">Automatic (British English)</option>' +
    VOICES.map((v) => `<option value="${esc(v.name)}">${esc(v.name)} (${v.lang})</option>`).join("");
  sel.value = SETTINGS.voice || "";
}
if ("speechSynthesis" in window) {
  loadVoices(); speechSynthesis.onvoiceschanged = loadVoices;
}
function speak(text, rate) {
  if (!("speechSynthesis" in window) || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = VOICES.find((x) => x.name === SETTINGS.voice) || VOICES.find((x) => x.lang === "en-GB") || VOICES[0];
  if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "en-GB";
  u.rate = rate || SETTINGS.rate || 0.9;
  speechSynthesis.speak(u);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-speak]");
  if (b) { e.stopPropagation(); speak(b.dataset.speak, b.dataset.rate ? +b.dataset.rate : undefined); }
});
const speakBtn = (t, slow) => `<button class="speak" title="Listen" data-speak="${esc(t)}"${slow ? ' data-rate="0.6"' : ""}>${icon(slow ? "turtle" : "volume-2")}</button>`;

// ================= routing =================
const VIEWS = { vocab: renderVocab, review: startReview, quiz: () => { fillTopicSelects(); }, grammar: renderNotes, stats: renderStats, ocr: () => {}, settings: renderSettings };
function route() {
  const tab = (location.hash || "#vocab").slice(1);
  const name = VIEWS[tab] ? tab : "vocab";
  $$(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + name));
  $$("#tabs a").forEach((a) => a.classList.toggle("active", a.dataset.tab === name));
  VIEWS[name]();
}
window.addEventListener("hashchange", route);

async function refreshBadges() {
  const due = await countDue();
  const { streak, activeToday } = await computeStreak();
  $("#dueCount").textContent = due;
  if ($("#heroDue")) $("#heroDue").textContent = due;
  $("#dueCount").classList.toggle("hidden", !due);
  $("#streakBadge").innerHTML = icon("flame") + " " + `${streak} ${streak === 1 ? "day" : "days"}`;
  $("#streakBadge").title = activeToday ? "You studied today!" : "Not studied yet today: review a few cards to keep your streak";
  $("#streakBadge").style.opacity = activeToday ? 1 : 0.6;
}

// ================= topics (from word tags) =================
const NO_TOPIC = "__none__";
function wordTopics(w) {
  const t = (w.tags || "").split(/[,;#]/).map((x) => x.trim().toLowerCase()).filter(Boolean);
  return t.length ? [...new Set(t)] : [NO_TOPIC];
}
const topicLabel = (t) => (t === NO_TOPIC ? "No topic" : t === "ielts-starter" ? "IELTS starter" : t);
function inTopic(w, topic) { return !topic || wordTopics(w).includes(topic); }
async function topicCounts() {
  const counts = new Map();
  for (const w of await db.words.toArray()) for (const t of wordTopics(w)) counts.set(t, (counts.get(t) || 0) + 1);
  return [...counts.entries()].sort((a, b) => (a[0] === NO_TOPIC) - (b[0] === NO_TOPIC) || b[1] - a[1] || a[0].localeCompare(b[0]));
}
// keep the three topic dropdowns in sync with the tags in the bank
async function fillTopicSelects() {
  const list = await topicCounts();
  for (const id of ["topicFilter", "reviewTopic", "quizTopic"]) {
    const sel = $("#" + id); if (!sel) continue;
    const cur = sel.value;
    sel.innerHTML = `<option value="">All topics</option>` + list.map(([t, n]) => `<option value="${esc(t)}">${esc(topicLabel(t))} (${n})</option>`).join("");
    sel.value = list.some(([t]) => t === cur) ? cur : "";
  }
  return list;
}
let STUDY_TOPIC = "";

// ================= vocabulary =================
function wordCardHtml(w) {
  const status = !w.lastReview ? "Not learned" : w.interval >= 21 ? "Mastered" : "Learning";
  const next = w.due ? new Date(w.due).toLocaleDateString("en-GB") : "—";
  return `<div class="wcard" data-id="${w.id}">
    <div class="actions">
      <button data-edit="${w.id}" title="Edit">${icon("pencil")}</button>
      <button data-del="${w.id}" title="Delete">${icon("trash-2")}</button>
    </div>
    <div class="head"><span class="word">${esc(w.word)}</span>${speakBtn(w.word)}${speakBtn(w.word, true)}</div>
    <div class="head"><span class="ipa">${esc(w.ipa)}</span>${w.pos ? `<span class="pos">${esc(w.pos)}</span>` : ""}</div>
    <div class="meaning">${esc(w.meaning)}</div>
    ${w.definition ? `<div class="def">${esc(w.definition)}</div>` : ""}
    ${w.example ? `<div class="ex">${esc(w.example)} ${speakBtn(w.example)}</div>` : ""}
    ${w.exampleVi ? `<div class="exvi">${esc(w.exampleVi)}</div>` : ""}
    ${w.synonyms ? `<div class="def">≈ ${esc(w.synonyms)}</div>` : ""}
    <div class="meta">${status} · next review: ${next}${w.tags ? " · #" + esc(w.tags) : ""}</div>
  </div>`;
}

async function renderVocab() {
  const q = $("#search").value.trim().toLowerCase();
  const f = $("#filter").value;
  const now = endOfToday();
  let list = await db.words.orderBy("createdAt").reverse().toArray();
  $("#wordTotal").textContent = list.length;
  if (!POSFIX_RUNNING) {
    const missing = list.filter((w) => !w.pos).length;
    $("#posFix").classList.toggle("hidden", !missing);
    if (missing) $("#posFix").innerHTML = `<span>${missing} ${missing === 1 ? "word has" : "words have"} no part of speech (n, v, adj…).</span> <button id="posFixBtn">Fill in parts of speech</button>`;
  }
  $("#emptyVocab").classList.toggle("hidden", list.length > 0);
  if (q) list = list.filter((w) => w.word.includes(q) || (w.meaning || "").toLowerCase().includes(q));
  if (f === "new") list = list.filter((w) => !w.lastReview);
  if (f === "due") list = list.filter((w) => w.due && w.due <= now);
  if (f === "learning") list = list.filter((w) => w.lastReview && w.interval < 21);
  if (f === "mastered") list = list.filter((w) => w.interval >= 21);
  const topics = await fillTopicSelects();
  const topic = $("#topicFilter").value;
  if (topic) list = list.filter((w) => inTopic(w, topic));
  const real = topics.filter(([t]) => t !== NO_TOPIC);
  $("#topicChips").innerHTML = real.length
    ? `<span class="hint">Topics:</span> <button class="chip-btn${topic ? "" : " on"}" data-topic="">All</button>` +
      topics.map(([t, n]) => `<button class="chip-btn${t === topic ? " on" : ""}" data-topic="${esc(t)}">${esc(topicLabel(t))} <small>${n}</small></button>`).join("")
    : `<span class="hint">Add tags to your words (e.g. environment, education) to study by topic.</span>`;
  $("#topicActions").classList.toggle("hidden", !topic);
  if (topic) $("#topicActions").innerHTML = `<b>${esc(topicLabel(topic))}</b>: ${list.length} words
    <button class="primary" id="topicReview">${icon("repeat-2")} Review this topic</button>
    <button id="topicQuiz">${icon("lightbulb")} Quiz this topic</button>`;
  // Only draw a few cards so a big word bank stays fast; "Show more" reveals more.
  const shown = list.slice(0, vocabLimit);
  const rest = list.length - shown.length;
  $("#wordList").innerHTML = shown.map(wordCardHtml).join("");
  $("#vocabMore").innerHTML = rest > 0
    ? `<button id="vocabMoreBtn">Show ${Math.min(rest, VOCAB_STEP)} more (${rest} hidden)</button>`
      + (vocabLimit > VOCAB_STEP ? ` <button id="vocabLessBtn">Show less</button>` : "")
    : (vocabLimit > VOCAB_STEP ? `<button id="vocabLessBtn">Show less</button>` : "");
  refreshBadges();
}
// Fill missing part of speech (and empty IPA / definition) from the free dictionary.
let POSFIX_RUNNING = false;
$("#posFix").addEventListener("click", async (e) => {
  if (!e.target.closest("#posFixBtn") || POSFIX_RUNNING) return;
  POSFIX_RUNNING = true;
  const box = $("#posFix");
  const todo = (await db.words.toArray()).filter((w) => !w.pos);
  let ok = 0, fail = 0;
  for (let i = 0; i < todo.length; i++) {
    const w = todo[i];
    box.innerHTML = `<span>Looking up part of speech ${i + 1}/${todo.length}: <b>${esc(w.word)}</b>…</span>`;
    try {
      const d = await lookupDictionary(w.word);
      const upd = {};
      for (const k of ["pos", "ipa", "definition"]) if (!w[k] && d[k]) upd[k] = d[k];
      if (upd.pos) { await db.words.update(w.id, upd); ok++; } else fail++;
    } catch { fail++; }
    await new Promise((r) => setTimeout(r, 150));
  }
  POSFIX_RUNNING = false;
  toast(`Added part of speech to ${ok} words` + (fail ? `; ${fail} couldn't be found (usually phrases), edit them to fill in by hand` : ""), 6000);
  renderVocab();
});
const VOCAB_STEP = 6;
let vocabLimit = VOCAB_STEP;
$("#vocabMore").addEventListener("click", (e) => {
  if (e.target.closest("#vocabMoreBtn")) { vocabLimit += VOCAB_STEP; renderVocab(); }
  else if (e.target.closest("#vocabLessBtn")) { vocabLimit = VOCAB_STEP; renderVocab(); }
});
$("#search").addEventListener("input", () => { vocabLimit = VOCAB_STEP; renderVocab(); });
$("#topicFilter").addEventListener("change", () => { vocabLimit = VOCAB_STEP; renderVocab(); });
$("#topicChips").addEventListener("click", (e) => {
  const b = e.target.closest("[data-topic]"); if (!b) return;
  $("#topicFilter").value = b.dataset.topic; vocabLimit = VOCAB_STEP; renderVocab();
});
$("#topicActions").addEventListener("click", (e) => {
  const t = $("#topicFilter").value;
  if (e.target.closest("#topicReview")) { STUDY_TOPIC = t; $("#reviewTopic").value = t; location.hash = "#review"; }
  if (e.target.closest("#topicQuiz")) { $("#quizTopic").value = t; location.hash = "#quiz"; }
});
$("#filter").addEventListener("change", () => { vocabLimit = VOCAB_STEP; renderVocab(); });

const DRAFT_FIELDS = [
  ["word", "Word"], ["ipa", "IPA"], ["pos", "Part of speech"], ["meaning", "Vietnamese meaning"],
  ["definition", "Definition (EN)"], ["example", "Example sentence"], ["exampleVi", "Example translation"],
  ["synonyms", "Synonyms / collocations"], ["tags", "Tags (e.g. environment)"]
];
function showDraft(d, notes = [], editingId = null) {
  $("#draft").innerHTML = `<div class="draft">
    <div class="row between"><b>${editingId ? "Edit word" : "Check, then save"}</b><span class="hint">${esc(d.source || "")}</span></div>
    ${notes.map((n) => `<p class="hint warn">${icon("triangle-alert")} ${esc(n)}</p>`).join("")}
    <div class="grid">
      ${DRAFT_FIELDS.map(([k, label]) => `<label for="d_${k}">${label}</label>${
        k === "example" || k === "exampleVi" || k === "definition"
          ? `<textarea id="d_${k}" rows="2">${esc(d[k])}</textarea>`
          : `<input id="d_${k}" value="${esc(d[k])}" />`}`).join("")}
    </div>
    <div class="row" style="margin-top:10px">
      <button class="primary" id="draftSave">${icon("save")} Save</button>
      ${speakBtn(d.word)}
      <button id="draftCancel">Cancel</button>
    </div></div>`;
  $("#draftCancel").onclick = () => ($("#draft").innerHTML = "");
  $("#draftSave").onclick = async () => {
    const f = {}; DRAFT_FIELDS.forEach(([k]) => (f[k] = $("#d_" + k).value.trim()));
    try {
      if (editingId) {
        f.word = f.word.toLowerCase();
        await db.words.update(editingId, f);
        toast("Changes saved");
      } else {
        await addWord(f);
        toast(`Added "${f.word}"`);
      }
      $("#draft").innerHTML = ""; $("#addWord").value = ""; $("#dupHint").className = "dup-hint hidden"; $("#addWord").focus();
      renderVocab();
    } catch (e) { toast(e.message, 4000); }
  };
}

// ---- duplicate check before adding ----
function normWord(w) { return (w || "").trim().toLowerCase().replace(/\s+/g, " "); }
// simple English word-form candidates: declines/declined/declining -> decline, studies -> study...
function baseForms(w) {
  const out = new Set();
  const add = (x) => x && x !== w && x.length > 2 && out.add(x);
  if (w.includes(" ")) return [...out];
  if (/ies$/.test(w)) add(w.slice(0, -3) + "y");
  if (/es$/.test(w)) add(w.slice(0, -2));
  if (/s$/.test(w)) add(w.slice(0, -1));
  if (/ied$/.test(w)) add(w.slice(0, -3) + "y");
  if (/ed$/.test(w)) { add(w.slice(0, -2)); add(w.slice(0, -1)); }
  if (/ing$/.test(w)) { add(w.slice(0, -3)); add(w.slice(0, -3) + "e"); }
  if (/ly$/.test(w)) add(w.slice(0, -2));
  add(w + "s"); add(w + "ed"); add(w + "ing"); add(w + "ly");
  return [...out];
}
async function findExisting(raw) {
  const w = normWord(raw);
  if (!w) return {};
  const exact = await db.words.where("word").equals(w).first();
  if (exact) return { exact };
  const forms = baseForms(w);
  const similar = forms.length ? await db.words.where("word").anyOf(forms).toArray() : [];
  return { similar };
}
async function showDupHint() {
  const raw = $("#addWord").value;
  const { exact, similar } = await findExisting(raw);
  if (normWord(raw) !== normWord($("#addWord").value)) return; // user kept typing
  const box = $("#dupHint");
  if (exact) {
    box.innerHTML = `${icon("circle-check-big")} <b>"${esc(exact.word)}"</b> is already in your bank${exact.meaning ? `: ${esc(exact.meaning)}` : ""}. <a href="#" data-showword="${exact.id}">View card</a>`;
    box.className = "dup-hint is-dup";
  } else if (similar && similar.length) {
    box.innerHTML = `${icon("triangle-alert")} Similar word already in your bank: ${similar.map((x) => `<b>${esc(x.word)}</b>`).join(", ")}. You can still add it if it's a different word.`;
    box.className = "dup-hint is-similar";
  } else { box.className = "dup-hint hidden"; box.innerHTML = ""; }
}
let dupTimer = null;
$("#addWord").addEventListener("input", () => { clearTimeout(dupTimer); dupTimer = setTimeout(showDupHint, 200); });
$("#dupHint").addEventListener("click", async (e) => {
  const a = e.target.closest("[data-showword]"); if (!a) return;
  e.preventDefault();
  const w = await db.words.get(+a.dataset.showword); if (!w) return;
  $("#search").value = w.word; $("#filter").value = "all"; vocabLimit = VOCAB_STEP; await renderVocab();
  $("#wordList").scrollIntoView({ behavior: "smooth", block: "start" });
});

$("#addForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const word = normWord($("#addWord").value);
  if (!word) return;
  if ((await findExisting(word)).exact) { await showDupHint(); return toast(`"${word}" is already in your bank, not looked up again`); }
  const btn = $("#addForm button"); btn.disabled = true; btn.textContent = "Looking up…";
  try {
    const { draft, notes } = await lookupWord(word, SETTINGS);
    if (draft.word && normWord(draft.word) !== word && (await findExisting(draft.word)).exact)
      notes.unshift(`The base form "${draft.word}" is already in your bank. Check before saving to avoid duplicates.`);
    showDraft(draft, notes);
  } finally { btn.disabled = false; btn.innerHTML = icon("search") + " Look up &amp; add"; }
});

$("#wordList").addEventListener("click", async (e) => {
  const ed = e.target.closest("[data-edit]"), del = e.target.closest("[data-del]");
  if (ed) {
    const w = await db.words.get(+ed.dataset.edit);
    showDraft(w, [], w.id); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  if (del) {
    const w = await db.words.get(+del.dataset.del);
    if (confirm(`Delete "${w.word}"?`)) { await db.words.delete(w.id); renderVocab(); }
  }
});

document.querySelector("[data-focus-add]").addEventListener("click", (e) => {
  e.preventDefault(); $("#addWord").scrollIntoView({ behavior: "smooth", block: "center" }); $("#addWord").focus();
});

// add many words in a row (used by bulk box and OCR)
async function addMany(words, statusEl) {
  let ok = 0, skip = 0, fail = 0;
  for (let i = 0; i < words.length; i++) {
    const w = normWord(words[i]); if (!w) continue;
    statusEl.textContent = `Looking up ${i + 1}/${words.length}: ${w}…`;
    if (await db.words.where("word").equals(w).first()) { skip++; continue; }
    try {
      const { draft } = await lookupWord(w, SETTINGS);
      await addWord(draft); ok++;
    } catch { fail++; }
  }
  statusEl.textContent = `Done: added ${ok}, already in bank ${skip}, failed ${fail}.`;
  renderVocab();
}
$("#bulkAdd").addEventListener("click", () => {
  const words = [...new Set($("#bulkWords").value.split(/\n|,/).map((s) => s.trim()).filter(Boolean))];
  if (words.length) addMany(words, $("#bulkStatus"));
});

// ================= review (flashcards) =================
let RV = null;
async function startReview() {
  await fillTopicSelects();
  $("#reviewTopic").value = STUDY_TOPIC;
  STUDY_TOPIC = $("#reviewTopic").value;
  const queue = await getDueCards(SETTINGS.newPerDay, STUDY_TOPIC ? (w) => inTopic(w, STUDY_TOPIC) : null);
  RV = { queue, done: 0, total: queue.length, flipped: false };
  showCard();
}
$("#reviewTopic").addEventListener("change", () => { STUDY_TOPIC = $("#reviewTopic").value; startReview(); });
const EXTRA_NEW = 10;
async function showDone(area) {
  const left = (await db.words.where("due").equals(0).toArray()).filter((w) => inTopic(w, STUDY_TOPIC)).length;
  const more = left
    ? `<button class="primary" id="learnMore">${icon("plus")} Learn ${Math.min(EXTRA_NEW, left)} more new words</button>
       <p class="hint">${left} new words not learned yet.</p>`
    : "";
  area.innerHTML = (RV.total
    ? `<h2>${icon("party-popper","c-pink")} Done! You reviewed ${RV.done} cards.</h2><p class="hint">Come back tomorrow to keep your streak. Want more practice? Try the <a href="#quiz">Quiz</a>.</p>`
    : `<h2>No cards to review right now ${icon("thumbs-up","c-lime")}</h2>` +
      (left ? "" : `<p class="hint">Add new words in the <a href="#vocab">Vocabulary</a> tab.</p>`)) + more;
  const btn = $("#learnMore");
  if (btn) btn.onclick = async () => {
    btn.disabled = true;
    const fresh = (await db.words.where("due").equals(0).sortBy("createdAt")).filter((w) => inTopic(w, STUDY_TOPIC));
    const pick = fresh.slice(0, EXTRA_NEW);
    if (!pick.length) return showDone(area);
    RV.queue.push(...pick); RV.total += pick.length;
    showCard();
  };
  refreshBadges();
}
function showCard() {
  const area = $("#reviewArea");
  if (!RV.queue.length) { showDone(area); return; }
  const w = RV.queue[0];
  RV.flipped = false;
  const isNew = !w.lastReview;
  area.innerHTML = `
    <div class="progressbar"><div style="width:${(RV.done / (RV.done + RV.queue.length)) * 100}%"></div></div>
    <div class="session-bar"><span class="hint">${RV.queue.length} cards left ${isNew ? "· <b>new word</b>" : ""}</span>
      <button id="rvQuit" class="quit-btn" title="Stop reviewing (Esc)">${icon("x")} Stop</button></div>
    <div class="flash" id="flash">
      <div class="word">${esc(w.word)}</div>
      <div class="ipa">${esc(w.ipa)} ${speakBtn(w.word)}${speakBtn(w.word, true)}</div>
      <div id="back" class="hidden">
        <hr />
        <div class="meaning">${esc(w.meaning)} ${w.pos ? `<span class="hint">(${esc(w.pos)})</span>` : ""}</div>
        ${w.definition ? `<div class="hint">${esc(w.definition)}</div>` : ""}
        ${w.example ? `<p class="ex">“${esc(w.example)}” ${speakBtn(w.example)}</p>` : ""}
        ${w.exampleVi ? `<div class="hint">${esc(w.exampleVi)}</div>` : ""}
      </div>
      <div id="tapHint" class="hint">Recall the meaning, then tap the card or press Space to flip</div>
    </div>
    <div class="grades hidden" id="grades">
      ${[["Again", 0, "g-again"], ["Hard", 1, "g-hard"], ["Good", 2, "g-good"], ["Easy", 3, "g-easy"]]
        .map(([l, g, c]) => `<button class="${c}" data-grade="${g}">${g + 1}. ${l}<small>${previewInterval(w, g)}</small></button>`).join("")}
    </div>`;
  speak(w.word);
  $("#flash").onclick = flip;
  $("#rvQuit").onclick = quitReview;
  $$("#grades button").forEach((b) => (b.onclick = () => grade(+b.dataset.grade)));
}
function quitReview() {
  if (!RV) return;
  const left = RV.queue.length;
  RV.queue = [];
  $("#reviewArea").innerHTML = `<h2>Review stopped</h2>
    <p class="hint">You reviewed ${RV.done} ${RV.done === 1 ? "card" : "cards"}; your progress is saved. ${left} ${left === 1 ? "card is" : "cards are"} still waiting.</p>
    <button class="primary" id="rvResume">${icon("repeat-2")} Continue reviewing</button>`;
  $("#rvResume").onclick = startReview;
  RV = null; refreshBadges();
}
function flip() {
  if (!RV || RV.flipped) return;
  RV.flipped = true;
  $("#back").classList.remove("hidden"); $("#tapHint").classList.add("hidden");
  $("#grades").classList.remove("hidden");
}
async function grade(g) {
  const w = RV.queue.shift();
  const upd = await reviewWord(w, g);
  if (g === 0) RV.queue.push(upd); // see it again in this session
  else RV.done++;
  showCard(); refreshBadges();
}
document.addEventListener("keydown", (e) => {
  if (!$("#view-review").classList.contains("active") || !RV || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.key === "Escape" && RV.queue.length) { quitReview(); return; }
  if (e.code === "Space") { e.preventDefault(); flip(); }
  if (RV.flipped && ["1", "2", "3", "4"].includes(e.key)) grade(+e.key - 1);
});

// ================= quiz =================
let QZ = null;
$("#quizStart").addEventListener("click", async () => {
  const types = $$('input[name="qtype"]:checked').map((i) => i.value);
  if (!types.length) return toast("Pick at least one question type");
  const qTopic = $("#quizTopic").value;
  // only quiz words you have already studied in Review; other words are used only as wrong options
  const all = (await db.words.toArray()).filter((w) => w.meaning);
  if (all.length < 4) return toast("You need at least 4 words with meanings in your bank");
  let pool = all.filter((w) => w.lastReview && inTopic(w, qTopic));
  if (!pool.length) return toast(qTopic ? "No learned words in this topic yet. Study some in Review first." : "No learned words yet. Study some in Review first.", 4000);
  const src = $("#quizSource").value;
  if (src === "recent") pool = pool.sort((a, b) => b.lastReview - a.lastReview).slice(0, 50);
  if (src === "weak") pool = pool.sort((a, b) => (b.wrong + b.lapses * 2) - (a.wrong + a.lapses * 2)).slice(0, 30);
  const n = Math.min(+$("#quizN").value || 10, 50, pool.length);
  const picked = [];
  while (picked.length < n) picked.push(...shuffle(pool));
  QZ = { all, qs: picked.slice(0, n).map((w) => makeQuestion(w, types[Math.floor(Math.random() * types.length)], all)), i: 0, score: 0, wrongs: [] };
  $("#quizSetup").classList.add("hidden");
  showQuestion();
});

function findInSentence(word, sentence) {
  const base = word.replace(/e$/, "").replace(/y$/, "");
  const re = new RegExp(`\\b(${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[a-z]*)\\b`, "i");
  const m = sentence.match(re);
  return m && m[1].length <= word.length + 4 ? m[1] : null;
}
function makeQuestion(w, type, all) {
  if (type === "fill") {
    const form = w.example && findInSentence(w.word, w.example);
    if (form) return { type, w, answer: form, prompt: w.example.replace(form, "_____"), hint: w.meaning };
    type = "write";
  }
  if (type === "mc") {
    const reverse = Math.random() < 0.5;
    const others = shuffle(all.filter((x) => x.id !== w.id && x.meaning !== w.meaning)).slice(0, 3);
    const opts = shuffle([w, ...others]);
    return reverse
      ? { type, w, reverse, prompt: w.meaning, options: opts.map((o) => o.word), answer: w.word }
      : { type, w, reverse, prompt: w.word, options: opts.map((o) => o.meaning), answer: w.meaning };
  }
  if (type === "listen") return { type, w, answer: w.word };
  return { type: "write", w, answer: w.word, prompt: w.meaning };
}

function showQuestion() {
  const area = $("#quizArea");
  if (QZ.i >= QZ.qs.length) return finishQuiz();
  const q = QZ.qs[QZ.i];
  const head = `<div class="progressbar"><div style="width:${(QZ.i / QZ.qs.length) * 100}%"></div></div>
    <div class="session-bar"><span class="hint">Question ${QZ.i + 1}/${QZ.qs.length} · Correct ${QZ.score}</span>
      <button id="qQuit" class="quit-btn" title="Quit quiz">${icon("x")} Quit</button></div>`;
  let body = "";
  if (q.type === "mc") {
    body = `<div class="hint">${q.reverse ? "Pick the English word for:" : "Pick the correct meaning:"}</div>
      <div class="q-prompt">${esc(q.prompt)} ${q.reverse ? "" : speakBtn(q.prompt)}</div>
      <div class="q-options">${q.options.map((o, k) => `<button data-opt="${k}">${k + 1}. ${esc(o)}</button>`).join("")}</div>`;
  } else if (q.type === "fill") {
    body = `<div class="hint">Fill in the missing word (hint: ${esc(q.hint)})</div>
      <div class="q-prompt">${esc(q.prompt)}</div>${inputHtml()}`;
  } else if (q.type === "listen") {
    body = `<div class="hint">Listen and write the word</div>
      <div class="q-prompt">${speakBtn(q.answer)} ${speakBtn(q.answer, true)}</div>${inputHtml()}`;
  } else {
    body = `<div class="hint">Write the English word for:</div><div class="q-prompt">${esc(q.prompt)}</div>${inputHtml()}`;
  }
  area.innerHTML = `<div class="q-box">${head}${body}<div id="fb" class="feedback"></div><div id="nextWrap"></div></div>`;
  if (q.type === "mc") $$("[data-opt]").forEach((b) => (b.onclick = () => answerMc(+b.dataset.opt)));
  else {
    const inp = $("#qInput"); inp.focus();
    $("#qForm").onsubmit = (e) => { e.preventDefault(); answerText(inp.value); };
    if (q.type === "listen") setTimeout(() => speak(q.answer), 300);
  }
}
const inputHtml = () => `<form id="qForm"><input id="qInput" class="q-input" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type your answer, then press Enter" /></form>`;

function answerMc(k) {
  const q = QZ.qs[QZ.i]; if (q.done) return; q.done = true;
  const ok = q.options[k] === q.answer;
  $$("[data-opt]").forEach((b, idx) => {
    if (q.options[idx] === q.answer) b.classList.add("right");
    else if (idx === k) b.classList.add("wrong");
  });
  result(ok);
}
function answerText(v) {
  const q = QZ.qs[QZ.i]; if (q.done) return; q.done = true;
  const norm = (s) => s.trim().toLowerCase().replace(/[^a-z' -]/g, "");
  const ok = norm(v) === norm(q.answer) || (q.type === "fill" && norm(v) === norm(q.w.word));
  $("#qInput").disabled = true;
  result(ok);
}
async function result(ok) {
  const q = QZ.qs[QZ.i];
  const w = q.w;
  $("#fb").className = "feedback " + (ok ? "ok" : "no");
  $("#fb").innerHTML = (ok ? icon("check") + " Correct! " : `${icon("x")} Answer: <b>${esc(q.answer)}</b>. `) +
    `<div class="hint">${esc(w.word)} ${esc(w.ipa)} — ${esc(w.meaning)}</div>`;
  if (!ok || q.type === "listen") speak(w.word);
  if (ok) QZ.score++;
  else {
    QZ.wrongs.push(w);
    // a mistake pulls an already-learned word back into today's review
    const upd = { wrong: (w.wrong || 0) + 1 };
    if (w.lastReview) upd.due = Date.now();
    await db.words.update(w.id, upd);
  }
  await logActivity({ quiz: 1, quizCorrect: ok ? 1 : 0 });
  $("#nextWrap").innerHTML = `<button class="primary" id="qNext" style="margin-top:12px">Next (Enter)</button>`;
  $("#qNext").onclick = () => { QZ.i++; showQuestion(); };
  $("#qNext").focus();
  refreshBadges();
}
// quit early: show the result for the questions answered so far, or go back to the setup
$("#quizArea").addEventListener("click", (e) => {
  if (!e.target.closest("#qQuit") || !QZ) return;
  const answered = QZ.i + ($("#qNext") ? 1 : 0);
  if (!answered) { $("#quizArea").innerHTML = ""; $("#quizSetup").classList.remove("hidden"); QZ = null; return; }
  QZ.qs = QZ.qs.slice(0, answered); QZ.i = answered;
  finishQuiz();
});
function finishQuiz() {
  const pct = Math.round((QZ.score / QZ.qs.length) * 100);
  const wr = [...new Map(QZ.wrongs.map((w) => [w.id, w])).values()];
  $("#quizArea").innerHTML = `<div class="q-box">
    <h2>Result: ${QZ.score}/${QZ.qs.length} (${pct}%) ${icon(pct >= 80 ? "party-popper" : pct >= 50 ? "thumbs-up" : "dumbbell", "c-purple")}</h2>
    ${wr.length ? `<h3>Words to revisit (added to today's reviews)</h3><div class="cards">${wr.map(wordCardHtml).join("")}</div>` : "<p>No mistakes!</p>"}
    <button class="primary" id="qAgain" style="margin-top:12px">New quiz</button></div>`;
  $$("#quizArea .actions").forEach((a) => a.remove());
  $("#qAgain").onclick = () => { $("#quizArea").innerHTML = ""; $("#quizSetup").classList.remove("hidden"); };
}

// ================= grammar notes =================
let currentNote = null;
function md(src) {
  const inline = (s) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, "$1<i>$2</i>")
    .replace(/`(.+?)`/g, "<code>$1</code>");
  let html = "", inList = false;
  for (const line of src.split("\n")) {
    const li = line.match(/^\s*[-*]\s+(.*)/);
    if (li) { if (!inList) { html += "<ul>"; inList = true; } html += `<li>${inline(li[1])}</li>`; continue; }
    if (inList) { html += "</ul>"; inList = false; }
    const h = line.match(/^(#{1,3})\s+(.*)/);
    if (h) html += `<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`;
    else if (line.startsWith(">")) html += `<blockquote>${inline(line.replace(/^>\s?/, ""))}</blockquote>`;
    else if (line.trim()) html += `<p>${inline(line)}</p>`;
  }
  return html + (inList ? "</ul>" : "");
}
const NOTE_SECTIONS = [
  ["t1", "Writing Task 1"], ["t2", "Writing Task 2"], ["wg", "Writing (general)"], ["other", "Other notes"]
];
const collapsedSections = new Set();
function noteSection(n) {
  const s = ((n.tags || "") + " " + (n.title || "")).toLowerCase();
  if (/task\s*1/.test(s)) return "t1";
  if (/task\s*2/.test(s)) return "t2";
  if (/writing/.test(s)) return "wg";
  return "other";
}
// List label: drop the "Task 1 · " / "Chung · " prefix (the section header already says it)
// and show the "06." number as a small badge. The stored title is unchanged.
function splitNoteTitle(full) {
  const m = full.match(/^(Task\s*\d|Chung)\s*·\s*(?:(\d+)\.\s*)?(.+)$/i);
  if (!m) return { prefix: "", num: "", label: full };
  return { prefix: m[1] + (m[2] ? " · " + m[2] : ""), num: m[2] || "", label: m[3] };
}
document.addEventListener("click", () => $("#nMenuPop")?.classList.add("hidden"));
function noteItemHtml(n) {
  const full = n.title || "(untitled)";
  const t = splitNoteTitle(full);
  const num = t.num ? `<span class="nnum">${esc(t.num)}</span>` : "";
  const label = t.label;
  return `<li data-note="${n.id}" class="${n.id === currentNote ? "active" : ""}" title="${esc(full)}">${num}<span class="nlabel">${esc(label)}</span></li>`;
}
function noteSort(a, b) {
  const oa = a.order ?? Infinity, ob = b.order ?? Infinity;
  if (oa !== ob) return oa - ob;
  return (b.updatedAt || 0) - (a.updatedAt || 0);
}
async function renderNotes() {
  const q = $("#noteSearch").value.trim().toLowerCase();
  let notes = await db.notes.toArray();
  if (q) notes = notes.filter((n) => (n.title + n.content + (n.tags || "")).toLowerCase().includes(q));
  const groups = NOTE_SECTIONS.map(([key, label]) => ({ key, label, items: notes.filter((n) => noteSection(n) === key).sort(noteSort) }))
    .filter((g) => g.items.length);
  $("#noteList").innerHTML = groups.map((g) => {
    const closed = collapsedSections.has(g.key) && !q;
    return `<li class="note-sec${closed ? " closed" : ""}" data-sec="${g.key}"><span>${esc(g.label)}</span><span class="count">${g.items.length}</span></li>` +
      (closed ? "" : g.items.map((n) => noteItemHtml(n)).join(""));
  }).join("") || '<li class="hint">No notes yet</li>';
  const first = groups[0]?.items[0];
  if (!currentNote && first) openNote(first.id, false);
  else if (!notes.length) $("#noteEditor").innerHTML = '<p class="empty">Click "+ New" to write your first grammar note, or "Import" to load a notes file.</p>';
}
$("#noteSearch").addEventListener("input", renderNotes);
$("#noteList").addEventListener("click", (e) => {
  const sec = e.target.closest("[data-sec]");
  if (sec) { const k = sec.dataset.sec; collapsedSections.has(k) ? collapsedSections.delete(k) : collapsedSections.add(k); renderNotes(); return; }
  const li = e.target.closest("[data-note]"); if (li) openNote(+li.dataset.note, false);
});
$("#noteImport").addEventListener("change", async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const r = await importNotes(await f.text());
    currentNote = null; await renderNotes();
    toast(`Imported: ${r.added} notes added, ${r.updated} updated` + (r.kept ? `, ${r.kept} already there skipped` : ""), 4000);
  } catch (err) { toast("Import failed: " + err.message, 4000); }
  e.target.value = "";
});
$("#noteNew").addEventListener("click", async () => {
  const id = await db.notes.add({ title: "New note", tags: "", content: "", updatedAt: Date.now() });
  currentNote = id; await renderNotes(); openNote(id, true);
});
async function openNote(id, edit) {
  currentNote = id;
  $$("#noteList li").forEach((li) => li.classList.toggle("active", +li.dataset.note === id));
  const n = await db.notes.get(id); if (!n) return;
  const ed = $("#noteEditor");
  if (!edit) {
    const t = splitNoteTitle(n.title || "(untitled)");
    const kicker = t.prefix ? `<div class="note-kicker">${esc(t.prefix)}</div>` : "";
    ed.innerHTML = `<div class="note-head"><div class="note-head-text">${kicker}<h2 class="note-h">${esc(t.label)}</h2></div>
      <div class="note-menu"><button id="nMenu" class="icon-btn" title="Options" aria-label="Options">⋯</button>
        <div class="note-menu-pop hidden" id="nMenuPop"><button id="nEdit">Edit note</button><button id="nDel" class="danger-text">Delete note</button></div></div></div>
      <div class="md">${md(n.content || "")}</div>`;
    $("#nMenu").onclick = (e) => { e.stopPropagation(); $("#nMenuPop").classList.toggle("hidden"); };
    $("#nEdit").onclick = () => openNote(id, true);
  } else {
    ed.innerHTML = `<input class="note-title" id="nTitle" value="${esc(n.title)}" />
      <input id="nTags" placeholder="Tags, e.g. tense, writing task 2" value="${esc(n.tags || "")}" style="width:100%;margin-bottom:8px" />
      <textarea id="nContent" rows="16" placeholder="Write your note. Supports: ## heading, **bold**, *italic*, - bullet, > tip">${esc(n.content)}</textarea>
      <div class="row" style="margin-top:8px"><button class="primary" id="nSave">${icon("save")} Save</button><button id="nDel" class="danger">Delete</button></div>`;
    $("#nSave").onclick = async () => {
      await db.notes.update(id, { title: $("#nTitle").value.trim() || "Note", tags: $("#nTags").value.trim(), content: $("#nContent").value, updatedAt: Date.now() });
      toast("Note saved"); await renderNotes(); openNote(id, false);
    };
  }
  $("#nDel").onclick = async () => {
    if (!confirm("Delete this note?")) return;
    await db.notes.delete(id); currentNote = null; renderNotes();
  };
}

// ================= stats =================
async function renderStats() {
  const words = await db.words.toArray();
  const acts = await db.activity.toArray();
  const byDay = Object.fromEntries(acts.map((a) => [a.day, a]));
  const { streak, best } = await computeStreak();
  const today = byDay[todayKey()] || {};
  const learned = words.filter((w) => w.lastReview).length;
  const mastered = words.filter((w) => w.interval >= 21).length;
  const due = await countDue();
  const totReviews = acts.reduce((s, a) => s + (a.reviews || 0), 0);
  const totCorrect = acts.reduce((s, a) => s + (a.correct || 0), 0);
  const totQuiz = acts.reduce((s, a) => s + (a.quiz || 0), 0);
  const totQuizOk = acts.reduce((s, a) => s + (a.quizCorrect || 0), 0);
  const goal = SETTINGS.goal || 20;
  const doneToday = (today.reviews || 0) + (today.quiz || 0);

  const days14 = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return d; });
  const vals = days14.map((d) => { const a = byDay[todayKey(d)] || {}; return (a.reviews || 0) + (a.quiz || 0); });
  const max = Math.max(goal, ...vals);

  // 18-week heatmap
  const heat = [...Array(126)].map((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - 125 + i);
    const a = byDay[todayKey(d)] || {}; const v = (a.reviews || 0) + (a.quiz || 0) + (a.added || 0);
    const l = !v ? "" : v < goal / 2 ? "l1" : v < goal ? "l2" : "l3";
    return `<div class="${l}" title="${d.toLocaleDateString("en-GB")}: ${v}"></div>`;
  }).join("");

  // upcoming week
  const up = [...Array(7)].map((_, i) => {
    const s = new Date(); s.setHours(0, 0, 0, 0); s.setDate(s.getDate() + i + 1);
    const e = s.getTime() + DAY_MS;
    return { d: s, n: words.filter((w) => w.due >= s.getTime() && w.due < e).length };
  });
  const upMax = Math.max(1, ...up.map((u) => u.n));

  const tile = (n, l) => `<div class="stat"><div class="n">${n}</div><div class="l">${l}</div></div>`;
  $("#statsArea").innerHTML = `
    <div class="stat-grid">
      ${tile(icon("flame","c-orange") + " " + streak, `day streak (best ${best})`)}
      ${tile(words.length, "words in bank")}
      ${tile(learned, "words learned")}
      ${tile(mastered, "words mastered (≥ 21 days)")}
      ${tile(due, "cards due today")}
      ${tile(totReviews ? Math.round((totCorrect / totReviews) * 100) + "%" : "—", "recall rate in reviews")}
      ${tile(totQuiz ? Math.round((totQuizOk / totQuiz) * 100) + "%" : "—", `correct in quizzes (${totQuiz} questions)`)}
    </div>
    <div class="panel">
      <h2>Today's goal: ${doneToday}/${goal} ${doneToday >= goal ? icon("circle-check-big","c-lime") : ""}</h2>
      <div class="goalbar"><div style="width:${Math.min(100, (doneToday / goal) * 100)}%"></div></div>
      <p class="hint">Counts reviews and quiz questions. ${today.added || 0} new words added today.</p>
    </div>
    <div class="panel">
      <h2>Last 14 days</h2>
      <div class="bars">${days14.map((d, i) => `<div class="b"><em>${vals[i] || ""}</em>
        <div class="fill ${vals[i] >= goal ? "goal" : ""}" style="height:${(vals[i] / max) * 100}%"></div>
        <span>${d.getDate()}/${d.getMonth() + 1}</span></div>`).join("")}</div>
    </div>
    <div class="panel"><h2>18-week calendar</h2><div class="heat">${heat}</div>
      <p class="hint">Darker = more study. Darkest green = goal reached.</p></div>
    <div class="panel"><h2>Upcoming reviews (next 7 days)</h2>
      <div class="bars" style="height:110px">${up.map((u) => `<div class="b"><em>${u.n || ""}</em>
        <div class="fill" style="height:${(u.n / upMax) * 100}%"></div><span>${u.d.getDate()}/${u.d.getMonth() + 1}</span></div>`).join("")}</div>
    </div>`;
  refreshBadges();
}

// ================= OCR import =================
const STOP = new Set(("a an the and or but if of to in on at by for with from as is are was were be been being am do does did have has had " +
  "i you he she it we they me him her us them my your his its our their this that these those there here what which who whom whose " +
  "when where why how not no yes so than too very can could will would shall should may might must just also only about into over " +
  "after before then out up down off again more most some any all each few other such own same both nor s t don now").split(" "));
let tesseractLoading = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve();
  return (tesseractLoading ||= new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
    s.onload = res; s.onerror = () => rej(new Error("Couldn't load Tesseract.js (needs internet)"));
    document.head.appendChild(s);
  }));
}
async function runOcr(file) {
  if (!file || !file.type.startsWith("image/")) return toast("Please choose an image file");
  const st = $("#ocrStatus");
  $("#ocrPreview").src = URL.createObjectURL(file); $("#ocrPreview").classList.remove("hidden");
  try {
    st.textContent = "Loading text recognition…";
    await loadTesseract();
    const { data } = await Tesseract.recognize(file, "eng", {
      logger: (m) => { if (m.progress != null) st.textContent = `${m.status} ${Math.round(m.progress * 100)}%`; }
    });
    st.textContent = "Finished reading the image.";
    $("#ocrText").value = data.text;
    $("#ocrResult").classList.remove("hidden");
    extractWords();
  } catch (e) { st.textContent = "Error: " + e.message; }
}
async function extractWords() {
  const text = $("#ocrText").value;
  const existing = new Set((await db.words.toArray()).map((w) => w.word));
  const words = [...new Set((text.toLowerCase().match(/[a-z][a-z'-]{2,}/g) || []).map((w) => w.replace(/^'+|['-]+$/g, "")))]
    .filter((w) => w.length >= 3 && !STOP.has(w));
  $("#ocrWords").innerHTML = words.map((w) => {
    const ex = existing.has(w);
    return `<label class="${ex ? "exists" : ""}" title="${ex ? "Already in your bank" : ""}"><input type="checkbox" value="${esc(w)}" ${ex ? "disabled" : ""} /> ${esc(w)}</label>`;
  }).join("") || '<span class="hint">No words found.</span>';
}
$("#ocrFile").addEventListener("change", (e) => runOcr(e.target.files[0]));
$("#ocrExtract").addEventListener("click", extractWords);
$("#ocrAll").addEventListener("click", () => $$("#ocrWords input:not(:disabled)").forEach((i) => (i.checked = true)));
$("#ocrNone").addEventListener("click", () => $$("#ocrWords input").forEach((i) => (i.checked = false)));
$("#ocrAdd").addEventListener("click", () => {
  const sel = $$("#ocrWords input:checked").map((i) => i.value);
  if (!sel.length) return toast("No words selected");
  addMany(sel, $("#ocrAddStatus")).then(extractWords);
});
const dz = $("#dropZone");
dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("over"); });
dz.addEventListener("dragleave", () => dz.classList.remove("over"));
dz.addEventListener("drop", (e) => { e.preventDefault(); dz.classList.remove("over"); runOcr(e.dataTransfer.files[0]); });
document.addEventListener("paste", (e) => {
  const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith("image/"));
  if (!item) return;
  e.preventDefault();
  if (location.hash !== "#ocr") location.hash = "#ocr";
  runOcr(item.getAsFile());
});

// ================= settings & data =================
function renderSettings() {
  $("#setGoal").value = SETTINGS.goal;
  $("#setNewPerDay").value = SETTINGS.newPerDay;
  $("#setRate").value = SETTINGS.rate; $("#rateVal").textContent = SETTINGS.rate + "x";
  $("#setKey").value = SETTINGS.geminiKey;
  $("#setModel").value = SETTINGS.geminiModel;
  loadVoices();
}
$("#setRate").addEventListener("input", (e) => ($("#rateVal").textContent = e.target.value + "x"));
$("#testVoice").addEventListener("click", () => {
  SETTINGS.voice = $("#setVoice").value; SETTINGS.rate = +$("#setRate").value;
  speak("Sustainable development is essential for future generations.");
});
$("#saveSettings").addEventListener("click", async () => {
  const s = {
    goal: Math.max(1, +$("#setGoal").value || 20),
    newPerDay: Math.max(0, +$("#setNewPerDay").value || 0),
    voice: $("#setVoice").value, rate: +$("#setRate").value,
    geminiKey: $("#setKey").value.trim(),
    geminiModel: $("#setModel").value.trim() || DEFAULT_SETTINGS.geminiModel
  };
  await saveSettings(s); Object.assign(SETTINGS, s);
  $("#settingsStatus").textContent = "Saved"; setTimeout(() => ($("#settingsStatus").textContent = ""), 2000);
});
$("#listModels").addEventListener("click", async () => {
  const key = $("#setKey").value.trim();
  if (!key) return toast("Paste an API key first");
  $("#modelList").textContent = "Loading…";
  try {
    const ms = await listGeminiModels(key);
    $("#modelList").innerHTML = "Click to choose: " + ms.filter((m) => /flash|pro/.test(m))
      .map((m) => `<a href="#" data-model="${esc(m)}">${esc(m)}</a>`).join(" · ");
  } catch (e) { $("#modelList").textContent = "Error: " + e.message; }
});
$("#modelList").addEventListener("click", (e) => {
  const a = e.target.closest("[data-model]"); if (!a) return;
  e.preventDefault(); $("#setModel").value = a.dataset.model;
});
$("#exportBtn").addEventListener("click", async () => {
  const blob = new Blob([await exportAll()], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `ielts-vocab-backup-${todayKey()}.json`; a.click();
  await saveSettings({ lastBackup: Date.now() }); SETTINGS.lastBackup = Date.now();
  $("#dataStatus").textContent = "Backup downloaded. Keep it somewhere safe, like Google Drive or a USB stick.";
});
$("#importFile").addEventListener("change", async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const r = await importAll(await f.text());
    SETTINGS = await getSettings(); renderSettings();
    $("#dataStatus").textContent = `Restored: ${r.addedW} words added, ${r.updW} updated; ${r.addedN} notes added, ${r.updN} updated.`;
    refreshBadges();
  } catch (err) { $("#dataStatus").textContent = "" + err.message; }
  e.target.value = "";
});
$("#seedBtn").addEventListener("click", async () => {
  let n = 0;
  for (const [word, ipa, pos, meaning, example, exampleVi] of SEED_WORDS) {
    if (await db.words.where("word").equals(word).first()) continue;
    await db.words.add({ ...newWord({ word, ipa, pos, meaning, example, exampleVi, tags: "ielts-starter" }) }); n++;
  }
  for (const note of SEED_NOTES) {
    if (!(await db.notes.where("title").equals(note.title).first())) await db.notes.add({ ...note, updatedAt: Date.now() });
  }
  $("#dataStatus").textContent = `Added ${n} sample words and the sample grammar notes.`;
  refreshBadges();
});
$("#wipeBtn").addEventListener("click", async () => {
  if (!confirm("Delete ALL words, notes and study history? This cannot be undone.\nBack up first if needed.")) return;
  await Promise.all([db.words.clear(), db.notes.clear(), db.activity.clear()]);
  $("#dataStatus").textContent = "Data deleted."; refreshBadges();
});

// ================= start =================
(async function init() {
  hydrateIcons();
  try { await navigator.storage?.persist?.(); } catch {}
  SETTINGS = await getSettings();
  // first run: add the grammar notes so the tab isn't empty
  if (!(await db.notes.count()) && !SETTINGS.seededNotes) {
    await db.notes.bulkAdd(SEED_NOTES.map((n) => ({ ...n, updatedAt: Date.now() })));
    await saveSettings({ seededNotes: true });
  }
  route();
  // gentle backup reminder every 14 days once there is data
  refreshBadges();
  const oldest = await db.words.orderBy("createdAt").first();
  if (oldest && Date.now() - oldest.createdAt > 14 * DAY_MS && Date.now() - (SETTINGS.lastBackup || 0) > 14 * DAY_MS)
    toast("It's been a while since your last backup. Go to Settings → Back up.", 5000);
})();
