// Pano kuralları: arayüzden bağımsızdır, hem tarayıcıda hem Node testlerinde çalışır.
(function (root) {
  const STAGES = [
    { id: "fikir", name: "Fikir" },
    { id: "senaryo", name: "Senaryo" },
    { id: "kurgu", name: "Kurgu" },
    { id: "yayinda", name: "Yayında" },
  ];
  const APP = "shorts-panosu";

  const text = (v) => (typeof v === "string" ? v.trim() : "");
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

  function toISO(d) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  // Öğlen saati, yaz saati geçişlerinde günün kaymasını önler.
  const fromISO = (iso) => new Date(iso + "T12:00:00");

  function validDate(v) {
    return /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(fromISO(v)) && toISO(fromISO(v)) === v ? v : "";
  }

  function safeUrl(v) {
    try {
      return /^https?:$/.test(new URL(text(v)).protocol) ? text(v) : "";
    } catch {
      return "";
    }
  }

  function makeCard(fields) {
    const company = text(fields.company);
    if (!company) throw new Error("Şirket adı boş olamaz.");
    const stage = fields.stage || STAGES[0].id;
    if (!STAGES.some((s) => s.id === stage)) throw new Error("Bilinmeyen aşama: " + stage);
    const date = validDate(text(fields.date));
    return {
      id: text(fields.id) || newId(),
      company,
      stage,
      hook: text(fields.hook),
      script: text(fields.script),
      notes: text(fields.notes),
      date,
      time: date && /^([01]\d|2[0-3]):[0-5]\d$/.test(text(fields.time)) ? text(fields.time) : "",
      url: safeUrl(fields.url),
    };
  }

  // beforeId null ise kart aşamanın sonuna gider.
  function moveCard(cards, id, stage, beforeId) {
    const card = cards.find((c) => c.id === id);
    if (!card || id === beforeId) return cards;
    const rest = cards.filter((c) => c !== card);
    const at = rest.findIndex((c) => c.id === beforeId);
    rest.splice(at < 0 ? rest.length : at, 0, { ...card, stage });
    return rest;
  }

  function weekDays(iso, offset) {
    const monday = fromISO(iso);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + offset * 7);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(d.getDate() + i);
      return toISO(d);
    });
  }

  const serialize = (cards) => JSON.stringify({ app: APP, version: 1, cards }, null, 2);

  function parseBackup(raw) {
    const data = JSON.parse(raw);
    if (!data || data.app !== APP || data.version !== 1 || !Array.isArray(data.cards)) {
      throw new Error("Bu dosya bir Shorts panosu yedeği değil.");
    }
    const seen = new Set();
    return data.cards.map((c) => {
      const card = makeCard(c);
      if (seen.has(card.id)) card.id = newId();
      seen.add(card.id);
      return card;
    });
  }

  const api = { STAGES, toISO, fromISO, safeUrl, makeCard, moveCard, weekDays, serialize, parseBackup };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Board = api;
})(globalThis);
