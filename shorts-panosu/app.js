const KEY = "shorts-panosu";
const $ = (sel) => document.querySelector(sel);
const dialog = $("#dialog");
const form = $("#form");

let cards = load();
let weekOffset = 0;
let editingId = null;
let draggedId = null;
let savedForm = "";

// ---------- Saklama ----------
function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    return raw ? Board.parseBackup(raw) : [];
  } catch {
    // Okunamayan veriyi ilk kayıtta ezmemek için bir kopyasını sakla.
    try { if (raw) localStorage.setItem(KEY + "-bozuk", raw); } catch { /* depolama kapalı */ }
    say("Kayıtlı kartlar okunamadı. Elinde yedek varsa “Yedek yükle” ile geri getirebilirsin.", true);
    return [];
  }
}

function commit(next) {
  try {
    localStorage.setItem(KEY, Board.serialize(next));
  } catch {
    say("Değişiklik kaydedilemedi. Tarayıcının depolama alanı dolu ya da kapalı olabilir.", true);
    return false;
  }
  cards = next;
  render();
  return true;
}

function say(text, isError = false) {
  const box = $("#message");
  box.textContent = text;
  box.classList.toggle("error", isError);
  box.hidden = !text;
}

// ---------- Çizim ----------
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const formatDate = (iso, options) => Board.fromISO(iso).toLocaleDateString("tr-TR", options);

function render() {
  renderWeek();
  renderBoard();
}

function renderWeek() {
  const today = Board.toISO(new Date());
  const days = Board.weekDays(today, weekOffset);
  const range = { day: "numeric", month: "long" };
  $("#week-title").textContent = `${formatDate(days[0], range)} – ${formatDate(days[6], range)}`;

  let gaps = 0;
  $("#days").replaceChildren(...days.map((iso) => {
    const planned = cards.filter((c) => c.date === iso).sort((a, b) => a.time.localeCompare(b.time));
    const day = el("li", "day");
    day.classList.toggle("now", iso === today);
    const label = formatDate(iso, { weekday: "long", day: "numeric" });
    day.append(el("span", "day-name", label));
    if (!planned.length) {
      gaps++;
      day.classList.add("empty");
      const add = el("button", "gap", "Boş, ekle");
      add.type = "button";
      add.setAttribute("aria-label", `${label} boş, video ekle`);
      add.onclick = () => openCard(null, iso);
      day.append(add);
    }
    for (const card of planned) {
      const slot = el("button", "slot", [card.time, card.company].filter(Boolean).join(" "));
      slot.type = "button";
      slot.dataset.stage = card.stage;
      slot.onclick = () => openCard(card);
      day.append(slot);
    }
    return day;
  }));
  $("#week-gaps").textContent = gaps ? `${gaps} gün boş` : "Her gün dolu";
}

const EMPTY = {
  fikir: "Merak ettiğin ilk şirketi ekle.",
  senaryo: "Yazılacak fikri buraya sürükle.",
  kurgu: "Senaryosu biten kartı buraya sürükle.",
  yayinda: "Yayınladığın videolar burada durur.",
};

function renderBoard() {
  $("#board").replaceChildren(...Board.STAGES.map((stage) => {
    const list = cards.filter((c) => c.stage === stage.id);
    const column = el("section", "column");
    column.dataset.stage = stage.id;
    column.setAttribute("aria-label", stage.name);
    const head = el("div", "column-head");
    head.append(el("h2", "", stage.name), el("span", "count", String(list.length)));
    const box = el("div", "cards");
    box.append(...(list.length ? list.map(renderCard) : [el("p", "none", EMPTY[stage.id])]));
    column.append(head, box);

    column.ondragover = (e) => {
      if (!draggedId) return;
      e.preventDefault();
      clearDropMarks();
      column.classList.add("over");
      cardBelow(column, e.clientY)?.classList.add("before");
    };
    column.ondragleave = (e) => { if (!column.contains(e.relatedTarget)) clearDropMarks(); };
    column.ondrop = (e) => {
      if (!draggedId) return;
      e.preventDefault();
      const before = cardBelow(column, e.clientY);
      commit(Board.moveCard(cards, draggedId, stage.id, before ? before.dataset.id : null));
      draggedId = null;
      clearDropMarks();
    };
    return column;
  }));
}

function renderCard(card) {
  const node = el("article", "card");
  node.dataset.id = card.id;
  node.draggable = true;
  node.tabIndex = 0;
  node.setAttribute("role", "button");
  node.append(el("h3", "", card.company));
  if (card.hook) node.append(el("p", "", card.hook));
  const meta = [
    card.date && formatDate(card.date, { day: "numeric", month: "short", weekday: "short" }) + (card.time ? " " + card.time : ""),
    card.stage === "yayinda" && (card.url ? "Link eklendi" : "Link eksik"),
  ].filter(Boolean).join(", ");
  if (meta) node.append(el("p", "meta", meta));

  node.onclick = () => openCard(card);
  node.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openCard(card); }
  };
  node.ondragstart = (e) => {
    draggedId = card.id;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", card.company);
    node.classList.add("dragging");
  };
  node.ondragend = () => { draggedId = null; node.classList.remove("dragging"); clearDropMarks(); };
  return node;
}

function cardBelow(column, y) {
  return [...column.querySelectorAll(".card:not(.dragging)")].find((n) => {
    const box = n.getBoundingClientRect();
    return y < box.top + box.height / 2;
  });
}

function clearDropMarks() {
  document.querySelectorAll(".over, .before").forEach((n) => n.classList.remove("over", "before"));
}

// ---------- Ayrıntı penceresi ----------
const readForm = () => Object.fromEntries(new FormData(form));
const isDirty = () => dialog.open && JSON.stringify(readForm()) !== savedForm;

function openCard(card, date = "") {
  form.reset();
  editingId = card ? card.id : null;
  $("#dialog-title").textContent = card ? card.company : "Yeni fikir";
  $("#delete").hidden = !card;
  const values = card || { stage: "fikir", date };
  for (const [name, value] of Object.entries(values)) {
    if (form.elements.namedItem(name)) form.elements.namedItem(name).value = value;
  }
  form.elements.company.setCustomValidity("");
  form.elements.url.setCustomValidity("");
  dialog.showModal();
  dialog.scrollTop = 0;
  savedForm = JSON.stringify(readForm());
}

function closeCard() {
  if (!isDirty() || confirm("Kaydedilmemiş değişiklikler silinsin mi?")) dialog.close();
}

form.elements.company.oninput = (e) => e.target.setCustomValidity(e.target.value.trim() ? "" : "Şirket adını yaz.");
form.elements.url.oninput = (e) => {
  const v = e.target.value.trim();
  e.target.setCustomValidity(!v || Board.safeUrl(v) ? "" : "https:// ile başlayan bir link gir.");
};

form.onsubmit = (e) => {
  e.preventDefault();
  const card = Board.makeCard({ ...readForm(), id: editingId });
  const old = cards.find((c) => c.id === card.id);
  let next = old ? cards.map((c) => (c === old ? card : c)) : [...cards, card];
  if (old && old.stage !== card.stage) next = Board.moveCard(next, card.id, card.stage, null);
  if (commit(next)) { say(""); dialog.close(); }
  else alert("Kart kaydedilemedi. Senaryonu kaybetmemek için metni başka bir yere kopyala.");
};

$("#delete").onclick = () => {
  const card = cards.find((c) => c.id === editingId);
  if (!card) return dialog.close();
  if (confirm(`“${card.company}” kartı ve senaryosu silinsin mi?`) && commit(cards.filter((c) => c !== card))) dialog.close();
};
$("#cancel").onclick = closeCard;
dialog.addEventListener("cancel", (e) => { e.preventDefault(); closeCard(); });
// Chrome art arda Esc basılınca "cancel" olayını atlayabilir; bu yüzden tuşu da yakala.
dialog.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { e.preventDefault(); closeCard(); }
});
window.addEventListener("beforeunload", (e) => { if (isDirty()) e.preventDefault(); });

// ---------- Yedek ----------
$("#export").onclick = () => {
  const link = el("a");
  link.href = URL.createObjectURL(new Blob([Board.serialize(cards)], { type: "application/json" }));
  link.download = `shorts-panosu-${Board.toISO(new Date())}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
$("#import").onclick = () => $("#file").click();
$("#file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const next = Board.parseBackup(await file.text());
    const ok = !cards.length || confirm(`Panodaki ${cards.length} kartın yerine yedekteki ${next.length} kart gelsin mi?`);
    if (ok && commit(next)) say(`${next.length} kart yüklendi.`);
  } catch {
    say("Bu dosya yüklenemedi. Panodan indirdiğin .json yedeğini seç. Kartların değişmedi.", true);
  }
  e.target.value = "";
};

// ---------- Başlangıç ----------
$("#stage").append(...Board.STAGES.map((s) => new Option(s.name, s.id)));
$("#new").onclick = () => openCard(null);
$("#prev").onclick = () => { weekOffset--; renderWeek(); };
$("#next").onclick = () => { weekOffset++; renderWeek(); };
$("#today").onclick = () => { weekOffset = 0; renderWeek(); };
// Pano iki sekmede açıksa birbirinin kartlarını ezmesin.
window.addEventListener("storage", (e) => { if (e.key === KEY || e.key === null) { cards = load(); render(); } });
render();
