// Import vocabulary from Excel / CSV / TXT files.
const IMPORT_FIELDS = [
  ["", "Skip"], ["word", "Word"], ["ipa", "IPA"], ["pos", "Part of speech"], ["meaning", "Vietnamese meaning"],
  ["definition", "Definition (EN)"], ["example", "Example sentence"], ["exampleVi", "Example translation"],
  ["synonyms", "Synonyms"], ["tags", "Tags"]
];
// order matters: more specific patterns first
const HEADER_PATTERNS = [
  ["exampleVi", /(dịch.*(ví dụ|câu)|(ví dụ|câu).*(dịch|việt)|example.*(vi|trans))/i],
  ["example", /(ví dụ|vi du|example|sentence|câu)/i],
  ["ipa", /(ipa|phiên âm|phien am|pronunciation|phonetic|phát âm)/i],
  ["pos", /(^pos$|từ loại|loại từ|tu loai|part of speech|word type|^type$|^loại$)/i],
  ["synonyms", /(synonym|đồng nghĩa|dong nghia|collocation)/i],
  ["tags", /(tag|nhãn|topic|chủ đề|chu de|lesson|bài)/i],
  ["definition", /(definition|định nghĩa|dinh nghia|english meaning)/i],
  ["meaning", /(nghĩa|nghia|meaning|vietnamese|tiếng việt|^back$|^dịch$|translation)/i],
  ["word", /(^từ$|^tu$|word|term|vocab|từ vựng|tu vung|english|tiếng anh|^front$)/i]
];
const VI_CHARS = /[ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/i;

let IMP = null; // { rows, map, header }

// ---------- parsing ----------
function parseDelimited(text, delim) {
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"' && cur === "") q = true;
    else if (c === delim) { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cur); rows.push(row); row = []; cur = "";
    } else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
function detectDelimiter(text) {
  const sample = text.split(/\r?\n/).slice(0, 10).join("\n");
  const counts = ["\t", ";", ","].map((d) => [d, (sample.match(new RegExp(d === "\t" ? "\t" : d, "g")) || []).length]);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] ? counts[0][0] : null;
}
function parseTxt(text) {
  const d = detectDelimiter(text);
  if (d === "\t") return parseDelimited(text, "\t");
  // "word - meaning", "word: meaning", "word = meaning", or just "word"
  return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/^(.+?)\s*(?:\s[-–—]\s|:|=|\t)\s*(.+)$/);
    return m ? [m[1], m[2]] : [l];
  });
}
let xlsxLoading = null;
function loadXlsx() {
  if (window.XLSX) return Promise.resolve();
  return (xlsxLoading ||= new Promise((res, rej) => {
    const s = document.createElement("script"); s.src = "vendor/xlsx.full.min.js";
    s.onload = res; s.onerror = () => rej(new Error("Couldn't load the Excel reader"));
    document.head.appendChild(s);
  }));
}
async function readImportFile(file) {
  const name = file.name.toLowerCase();
  if (/\.(xlsx|xls|ods)$/.test(name)) {
    await loadXlsx();
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: false });
  }
  let text = await file.text();
  text = text.replace(/^\uFEFF/, "");
  if (/\.txt$/.test(name)) return parseTxt(text);
  const d = detectDelimiter(text) || ",";
  return parseDelimited(text, d);
}

// ---------- column guessing ----------
function guessHeader(row) {
  return row.some((c) => HEADER_PATTERNS.some(([, re]) => re.test(String(c).trim())));
}
function guessMap(rows, hasHeader) {
  const n = Math.max(...rows.slice(0, 20).map((r) => r.length));
  const map = Array(n).fill("");
  const used = new Set();
  if (hasHeader) {
    rows[0].forEach((h, i) => {
      const hit = HEADER_PATTERNS.find(([f, re]) => !used.has(f) && re.test(String(h).trim()));
      if (hit) { map[i] = hit[0]; used.add(hit[0]); }
    });
    if (used.has("word")) return map;
  }
  // guess from content
  const body = rows.slice(hasHeader ? 1 : 0, 30);
  const col = (i) => body.map((r) => String(r[i] ?? "").trim()).filter(Boolean);
  for (let i = 0; i < n; i++) {
    if (map[i]) continue;
    const vals = col(i); if (!vals.length) continue;
    const share = (fn) => vals.filter(fn).length / vals.length;
    let f = "";
    if (share((v) => /^\/.+\/$|^\[.+\]$/.test(v)) > 0.5) f = "ipa";
    else if (share((v) => /^(n|v|adj|adv|prep|conj|noun|verb|adjective|adverb)\.?(\s*\/\s*\w+)*$/i.test(v)) > 0.5) f = "pos";
    else if (share((v) => VI_CHARS.test(v) && v.split(" ").length > 6) > 0.5) f = "exampleVi";
    else if (share((v) => VI_CHARS.test(v)) > 0.4) f = "meaning";
    else if (share((v) => v.split(" ").length >= 5) > 0.5) f = "example";
    else if (!used.has("word")) f = "word";
    if (f && !used.has(f)) { map[i] = f; used.add(f); }
  }
  if (!used.has("word")) map[0] = "word";
  return map;
}

// ---------- UI ----------
function renderImportPreview() {
  const { rows, map, header } = IMP;
  const n = map.length;
  const sel = (i) => `<select data-col="${i}">${IMPORT_FIELDS.map(([v, l]) => `<option value="${v}" ${map[i] === v ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  const head = `<tr>${[...Array(n)].map((_, i) => `<th>${sel(i)}</th>`).join("")}</tr>`;
  const body = rows.slice(0, 8).map((r, k) => `<tr class="${header && k === 0 ? "hdr" : ""}">${[...Array(n)].map((_, i) => `<td title="${esc(r[i] ?? "")}">${esc(r[i] ?? "")}</td>`).join("")}</tr>`).join("");
  $("#filePreview").innerHTML = head + body;
  const items = importRows();
  const count = items.length;
  $("#fileCount").textContent = count;
  // tell the user up front how many of these words are already in the bank
  db.words.where("word").anyOf(items.map((f) => f.word)).toArray().then((have) => {
    const el = $("#fileDupInfo"); if (!el) return;
    el.textContent = have.length
      ? `${have.length}/${count} words are already in your bank (${have.slice(0, 5).map((w) => w.word).join(", ")}${have.length > 5 ? "…" : ""}). Choose what to do in "Words already in your bank".`
      : count ? "None of these words are in your bank yet." : "";
  });
  $("#fileGo").disabled = !count || !map.includes("word");
  if (rows.length > 8) $("#filePreview").insertAdjacentHTML("beforeend", `<tr><td colspan="${n}" class="hint">… and ${rows.length - 8} more rows</td></tr>`);
}
function importRows() {
  const { rows, map, header } = IMP;
  const out = [];
  const seen = new Set();
  for (const r of rows.slice(header ? 1 : 0)) {
    const f = {};
    map.forEach((field, i) => { if (field) f[field] = String(r[i] ?? "").trim(); });
    if (!f.word) continue;
    f.word = f.word.replace(/\s+/g, " ").toLowerCase();
    if (f.ipa && !/^[\/\[]/.test(f.ipa)) f.ipa = "/" + f.ipa + "/";
    if (seen.has(f.word)) continue;
    seen.add(f.word); out.push(f);
  }
  return out;
}

$("#fileImport").addEventListener("change", async (e) => {
  const file = e.target.files[0]; e.target.value = "";
  if (!file) return;
  $("#fileName").textContent = "Reading " + file.name + "…";
  try {
    const rows = (await readImportFile(file)).filter((r) => r.some((c) => String(c).trim()));
    if (!rows.length) throw new Error("The file is empty");
    const header = guessHeader(rows[0]);
    IMP = { rows, header, map: guessMap(rows, header) };
    $("#fileHeader").checked = header;
    $("#fileName").textContent = `${file.name}: ${rows.length} rows`;
    $("#fileStatus").textContent = "";
    $("#fileMap").classList.remove("hidden");
    renderImportPreview();
  } catch (err) {
    $("#fileName").textContent = "Error: " + err.message;
  }
});
$("#filePreview").addEventListener("change", (e) => {
  const s = e.target.closest("[data-col]"); if (!s) return;
  // a field can only be used once
  IMP.map = IMP.map.map((f, i) => (i === +s.dataset.col ? s.value : f === s.value ? "" : f));
  renderImportPreview();
});
$("#fileHeader").addEventListener("change", (e) => {
  IMP.header = e.target.checked;
  renderImportPreview();
});
$("#fileGo").addEventListener("click", async () => {
  const items = importRows();
  const doLookup = $("#fileLookup").checked;
  const dup = $("#fileDup").value;
  if (doLookup && items.length > 80 && !confirm(`Looking up ${items.length} words will take a few minutes, and free translation has a daily limit. Continue?`)) return;
  const st = $("#fileStatus"), btn = $("#fileGo");
  btn.disabled = true;
  let added = 0, updated = 0, skipped = 0, failed = 0;
  for (let i = 0; i < items.length; i++) {
    const f = items[i];
    st.textContent = `Importing ${i + 1}/${items.length}: ${f.word}…`;
    try {
      const cur = await db.words.where("word").equals(f.word).first();
      if (cur && dup === "skip") { skipped++; continue; }
      if (doLookup && (!f.ipa || !f.meaning || !f.example)) {
        const base = cur && dup === "merge" ? { ...cur, ...nonEmpty(f) } : f;
        if (!base.ipa || !base.meaning || !base.example) {
          const orig = { ...f };
          try {
            const { draft } = await lookupWord(f.word, SETTINGS);
            for (const k of Object.keys(draft)) if (!f[k] && draft[k] && k !== "source") f[k] = draft[k];
            // the looked-up translation belongs to the looked-up example, not the user's own one
            if (orig.example && !orig.exampleVi) f.exampleVi = await translateVi(orig.example).catch(() => "");
          } catch {}
        }
        // files often have meaning + example but no part of speech: fill it from the free dictionary
        // (no translation quota used)
        const hasPos = f.pos || (cur && dup === "merge" && cur.pos);
        if (!hasPos) {
          try {
            const d = await lookupDictionary(f.word);
            for (const k of ["pos", "ipa", "definition", "synonyms"]) if (!f[k] && d[k]) f[k] = d[k];
          } catch {}
        }
      }
      if (!cur) { await addWord(f); added++; }
      else if (dup === "overwrite") { await db.words.update(cur.id, f); updated++; }
      else {
        const fill = {};
        for (const [k, v] of Object.entries(f)) if (v && !cur[k]) fill[k] = v;
        if (Object.keys(fill).length) { await db.words.update(cur.id, fill); updated++; } else skipped++;
      }
    } catch { failed++; }
  }
  st.textContent = `Done: ${added} new words added, ${updated} updated, ${skipped} skipped${failed ? ", " + failed + " failed" : ""}.`;
  btn.disabled = false;
  toast(`Imported ${added} new words`);
  refreshBadges();
});
function nonEmpty(o) { return Object.fromEntries(Object.entries(o).filter(([, v]) => v)); }

$("#fileTemplate").addEventListener("click", async () => {
  await loadXlsx();
  const rows = [
    ["Word", "IPA", "Part of speech", "Meaning", "Example", "Example translation", "Synonyms", "Tags"],
    ["sustainable", "/səˈsteɪnəbl/", "adj", "bền vững", "We need more sustainable sources of energy.", "Chúng ta cần thêm nguồn năng lượng bền vững.", "eco-friendly", "environment"],
    ["tackle", "/ˈtækl/", "v", "giải quyết (vấn đề khó)", "The city must tackle traffic jams.", "Thành phố phải giải quyết kẹt xe.", "deal with", "city"],
    ["resilient", "", "", "", "", "", "", "Only the Word column is required; blanks are looked up"]
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [14, 16, 8, 24, 44, 44, 16, 16].map((w) => ({ wch: w }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Tu vung");
  XLSX.writeFile(wb, "mau-nhap-tu-vung.xlsx");
});
