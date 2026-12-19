// Word lookup: free dictionary + free translation by default, Gemini if the user adds a key.

async function fetchJson(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) {
    let msg = r.status + " " + r.statusText;
    try { const j = await r.json(); msg = j.error?.message || j.title || msg; } catch {}
    throw new Error(msg);
  }
  return r.json();
}

// English dictionary (free, no key): https://dictionaryapi.dev
async function lookupDictionary(word) {
  const data = await fetchJson("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(word));
  const entry = data[0];
  const ipa = entry.phonetic || entry.phonetics?.find((p) => p.text)?.text || "";
  const poses = [];
  let definition = "", example = "";
  const synonyms = new Set();
  for (const e of data) {
    for (const m of e.meanings || []) {
      if (m.partOfSpeech && !poses.includes(m.partOfSpeech)) poses.push(m.partOfSpeech);
      (m.synonyms || []).forEach((s) => synonyms.add(s));
      for (const d of m.definitions || []) {
        if (!definition) definition = d.definition;
        if (!example && d.example) example = d.example;
        (d.synonyms || []).forEach((s) => synonyms.add(s));
      }
    }
  }
  return {
    ipa: ipa && !ipa.startsWith("/") ? "/" + ipa + "/" : ipa,
    pos: poses.map(shortPos).join("/"),
    definition, example,
    synonyms: [...synonyms].slice(0, 5).join(", ")
  };
}
function shortPos(p) {
  return ({ noun: "n", verb: "v", adjective: "adj", adverb: "adv", preposition: "prep", conjunction: "conj", pronoun: "pron", interjection: "interj" })[p] || p;
}

// English → Vietnamese (free, no key): MyMemory
async function translateVi(text) {
  if (!text) return "";
  const j = await fetchJson("https://api.mymemory.translated.net/get?langpair=en|vi&q=" + encodeURIComponent(text.slice(0, 450)));
  const t = j.responseData?.translatedText || "";
  if (/MYMEMORY WARNING|QUOTA/i.test(t)) throw new Error("Free translation limit reached for today");
  return t;
}

// Optional: Google Gemini (user's own key)
async function lookupGemini(word, s) {
  const prompt = `You are an IELTS vocabulary tutor for a Vietnamese learner at band 4.5 aiming higher.
For the English word or phrase "${word}", return ONLY JSON with these keys:
{"word": base form, "ipa": British IPA between slashes, "pos": short part of speech like n, v, adj, adv (join with / if several),
"meaning": short Vietnamese meaning(s), "definition": simple English definition,
"example": one natural IELTS-style example sentence (B1-B2 level) using the word,
"exampleVi": Vietnamese translation of the example, "synonyms": up to 4 useful synonyms or collocations, comma separated}`;
  const model = (s.geminiModel || "gemini-flash-latest").replace(/^models\//, "");
  const j = await fetchJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": s.geminiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.3 }
      })
    }
  );
  const txt = j.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "";
  const out = JSON.parse(txt.replace(/^```json\s*|```$/g, ""));
  return {
    word: (out.word || word).toLowerCase(), ipa: out.ipa || "", pos: out.pos || "",
    meaning: out.meaning || "", definition: out.definition || "",
    example: out.example || "", exampleVi: out.exampleVi || "",
    synonyms: Array.isArray(out.synonyms) ? out.synonyms.join(", ") : out.synonyms || ""
  };
}
async function listGeminiModels(key) {
  const j = await fetchJson("https://generativelanguage.googleapis.com/v1beta/models?pageSize=100", { headers: { "x-goog-api-key": key } });
  return (j.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
    .map((m) => m.name.replace(/^models\//, ""));
}

// Main entry: always returns a draft (fields may be empty) plus notes about what failed.
async function lookupWord(word, settings) {
  word = word.trim();
  const draft = { word: word.toLowerCase(), ipa: "", pos: "", meaning: "", definition: "", example: "", exampleVi: "", synonyms: "" };
  const notes = [];
  if (settings.geminiKey) {
    try {
      const g = await lookupGemini(word, settings);
      Object.assign(draft, g);
      draft.source = "Gemini AI";
      // AI sometimes skips IPA: fill from dictionary
      if (!draft.ipa) { try { draft.ipa = (await lookupDictionary(word)).ipa; } catch {} }
      return { draft, notes };
    } catch (e) {
      notes.push("Gemini error: " + e.message + ". Falling back to the free dictionary.");
    }
  }
  try {
    Object.assign(draft, await lookupDictionary(word));
  } catch (e) {
    notes.push("Not found in the dictionary (" + e.message + ").");
  }
  try {
    draft.meaning = await translateVi(word);
    if (draft.example) draft.exampleVi = await translateVi(draft.example);
  } catch (e) {
    notes.push("Vietnamese translation error: " + e.message);
  }
  draft.source = "Free dictionary";
  return { draft, notes };
}
