// Local database (IndexedDB via Dexie) + spaced repetition + activity log.
const db = new Dexie("ielts-vocab");
db.version(1).stores({
  words: "++id, &word, due, createdAt, reps",
  notes: "++id, title, updatedAt",
  activity: "&day",          // { day: "2026-12-19", reviews, correct, added, quiz, quizCorrect }
  settings: "&key"
});

const DAY_MS = 86400000;

function todayKey(d = new Date()) {
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
function endOfToday() {
  const d = new Date(); d.setHours(23, 59, 59, 999); return d.getTime();
}

// ---------- settings ----------
const DEFAULT_SETTINGS = {
  goal: 20, newPerDay: 10, voice: "", rate: 0.9,
  geminiKey: "", geminiModel: "gemini-flash-latest"
};
async function getSettings() {
  const rows = await db.settings.toArray();
  const s = { ...DEFAULT_SETTINGS };
  rows.forEach((r) => (s[r.key] = r.value));
  return s;
}
async function saveSettings(obj) {
  await db.settings.bulkPut(Object.entries(obj).map(([key, value]) => ({ key, value })));
}

// ---------- words ----------
function newWord(fields) {
  return {
    word: fields.word.trim().toLowerCase().replace(/\s+/g, " "),
    ipa: fields.ipa || "",
    pos: fields.pos || "",
    meaning: fields.meaning || "",
    definition: fields.definition || "",
    example: fields.example || "",
    exampleVi: fields.exampleVi || "",
    synonyms: fields.synonyms || "",
    tags: fields.tags || "",
    createdAt: Date.now(),
    // SRS state
    due: 0, interval: 0, ease: 2.5, reps: 0, lapses: 0, lastReview: 0,
    wrong: 0 // quiz mistakes
  };
}
async function addWord(fields) {
  const w = newWord(fields);
  if (!w.word) throw new Error("The word is empty");
  const exists = await db.words.where("word").equals(w.word).first();
  if (exists) throw new Error(`"${w.word}" is already in your bank`);
  const id = await db.words.add(w);
  await logActivity({ added: 1 });
  return id;
}

// ---------- spaced repetition (SM-2 style) ----------
// grade: 0 = Again, 1 = Hard, 2 = Good, 3 = Easy
function schedule(w, grade, now = Date.now()) {
  const s = { interval: w.interval || 0, ease: w.ease || 2.5, reps: w.reps || 0, lapses: w.lapses || 0 };
  if (grade === 0) {
    s.lapses += 1; s.reps = 0; s.interval = 0;
    s.ease = Math.max(1.3, s.ease - 0.2);
    return { ...s, due: now + 10 * 60 * 1000, lastReview: now };
  }
  if (grade === 1) {
    s.interval = s.reps === 0 ? 1 : Math.max(1, Math.round(s.interval * 1.2));
    s.ease = Math.max(1.3, s.ease - 0.15);
  } else if (grade === 2) {
    s.interval = s.reps === 0 ? 1 : s.reps === 1 ? 3 : Math.round(s.interval * s.ease);
  } else {
    s.interval = s.reps === 0 ? 4 : Math.round(s.interval * s.ease * 1.3);
    s.ease += 0.15;
  }
  s.reps += 1;
  s.interval = Math.min(s.interval, 365);
  // due at the start of that day so it shows up in the morning
  const d = new Date(now + s.interval * DAY_MS); d.setHours(0, 0, 0, 0);
  return { ...s, due: d.getTime(), lastReview: now };
}
function previewInterval(w, grade) {
  const r = schedule(w, grade);
  if (grade === 0) return "10 min";
  return r.interval + (r.interval === 1 ? " day" : " days");
}

async function getDueCards(newLimit, keep) {
  const now = endOfToday();
  const ok = keep || (() => true);
  const due = (await db.words.where("due").between(1, now, true, true).toArray()).filter(ok);
  due.sort((a, b) => a.due - b.due);
  const doneNewToday = (await getActivity(todayKey()))?.newLearned || 0;
  const remainingNew = Math.max(0, newLimit - doneNewToday);
  const fresh = remainingNew
    ? (await db.words.where("due").equals(0).sortBy("createdAt")).filter(ok).slice(0, remainingNew)
    : [];
  return [...due, ...fresh];
}
async function countDue() {
  return db.words.where("due").between(1, endOfToday(), true, true).count();
}

async function reviewWord(w, grade) {
  const wasNew = !w.reps && !w.lastReview;
  const upd = schedule(w, grade);
  await db.words.update(w.id, upd);
  await logActivity({ reviews: 1, correct: grade > 0 ? 1 : 0, newLearned: wasNew ? 1 : 0 });
  return { ...w, ...upd };
}

// ---------- activity / streak ----------
async function getActivity(day) { return db.activity.get(day); }
async function logActivity(delta) {
  const day = todayKey();
  await db.transaction("rw", db.activity, async () => {
    const cur = (await db.activity.get(day)) || { day, reviews: 0, correct: 0, added: 0, quiz: 0, quizCorrect: 0, newLearned: 0 };
    for (const [k, v] of Object.entries(delta)) cur[k] = (cur[k] || 0) + v;
    await db.activity.put(cur);
  });
}
function isActive(a) { return a && ((a.reviews || 0) + (a.quiz || 0) + (a.added || 0)) > 0; }
async function computeStreak() {
  const all = await db.activity.toArray();
  const active = new Set(all.filter(isActive).map((a) => a.day));
  let streak = 0;
  const d = new Date();
  // today not studied yet still keeps yesterday's streak alive
  if (!active.has(todayKey(d))) d.setDate(d.getDate() - 1);
  while (active.has(todayKey(d))) { streak++; d.setDate(d.getDate() - 1); }
  // longest
  const days = [...active].sort();
  let best = 0, run = 0, prev = null;
  for (const k of days) {
    const t = new Date(k + "T00:00:00");
    run = prev && Math.round((t - prev) / DAY_MS) === 1 ? run + 1 : 1;
    best = Math.max(best, run); prev = t;
  }
  return { streak, best, activeToday: active.has(todayKey()) };
}

// ---------- backup ----------
async function exportAll() {
  const data = {
    app: "ielts-vocab", version: 1, exportedAt: new Date().toISOString(),
    words: await db.words.toArray(),
    notes: await db.notes.toArray(),
    activity: await db.activity.toArray(),
    settings: (await db.settings.toArray()).filter((s) => s.key !== "geminiKey")
  };
  return JSON.stringify(data, null, 1);
}
async function importAll(json) {
  const data = JSON.parse(json);
  if (data.app !== "ielts-vocab") throw new Error("This file is not a backup from this site");
  let addedW = 0, updW = 0, addedN = 0, updN = 0;
  await db.transaction("rw", db.words, db.notes, db.activity, db.settings, async () => {
    for (const w of data.words || []) {
      const { id, ...rest } = w;
      const cur = await db.words.where("word").equals(rest.word).first();
      if (!cur) { await db.words.add(rest); addedW++; }
      else if ((rest.lastReview || 0) >= (cur.lastReview || 0)) { await db.words.update(cur.id, rest); updW++; }
    }
    const nr = await mergeNotes(data.notes || []);
    addedN = nr.added; updN = nr.updated;
    for (const a of data.activity || []) {
      const cur = await db.activity.get(a.day);
      if (!cur || (a.reviews || 0) + (a.quiz || 0) > (cur.reviews || 0) + (cur.quiz || 0)) await db.activity.put(a);
    }
    if (data.settings) await db.settings.bulkPut(data.settings);
  });
  return { addedW, updW, addedN, updN };
}

// Merge notes by title: new titles are added, an existing note is replaced only if the
// incoming copy is newer. Nothing else in the database is touched.
async function mergeNotes(list) {
  let added = 0, updated = 0, kept = 0;
  for (const n of list) {
    if (!n || !n.title) continue;
    const { id, ...rest } = n;
    rest.tags = rest.tags || ""; rest.content = rest.content || ""; rest.updatedAt = rest.updatedAt || Date.now();
    const cur = await db.notes.where("title").equals(rest.title).first();
    if (!cur) { await db.notes.add(rest); added++; }
    else if (rest.updatedAt > (cur.updatedAt || 0)) { await db.notes.update(cur.id, rest); updated++; }
    else kept++;
  }
  return { added, updated, kept };
}
// Import a notes file (or a full backup, or a plain array) without touching words/settings.
async function importNotes(json) {
  const data = JSON.parse(json);
  const list = Array.isArray(data) ? data : data.notes;
  if (!Array.isArray(list)) throw new Error("This file has no notes");
  return db.transaction("rw", db.notes, () => mergeNotes(list));
}
