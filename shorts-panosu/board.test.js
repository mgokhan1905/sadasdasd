const test = require("node:test");
const assert = require("node:assert/strict");
const B = require("./board.js");

const card = (id, stage) => B.makeCard({ id, company: id, stage });
const ids = (cards) => cards.map((c) => c.id + ":" + c.stage);

test("yeni kart Fikir aşamasında başlar, metinler kırpılır", () => {
  const c = B.makeCard({ company: "  Costco " });
  assert.equal(c.company, "Costco");
  assert.equal(c.stage, "fikir");
  assert.ok(c.id);
});

test("şirket adı boş kart reddedilir", () => {
  assert.throws(() => B.makeCard({ company: "   " }));
});

test("kart başka aşamada istenen kartın önüne taşınır", () => {
  const cards = [card("a", "fikir"), card("b", "kurgu"), card("c", "kurgu")];
  assert.deepEqual(ids(B.moveCard(cards, "a", "kurgu", "c")), ["b:kurgu", "a:kurgu", "c:kurgu"]);
  assert.deepEqual(ids(B.moveCard(cards, "a", "kurgu", null)), ["b:kurgu", "c:kurgu", "a:kurgu"]);
  assert.equal(cards[0].stage, "fikir");
});

test("kart kendi önüne bırakılınca veya kart bilinmiyorsa sıra bozulmaz", () => {
  const cards = [card("a", "fikir"), card("b", "fikir")];
  assert.deepEqual(ids(B.moveCard(cards, "a", "fikir", "a")), ids(cards));
  assert.deepEqual(ids(B.moveCard(cards, "yok", "kurgu", null)), ids(cards));
});

test("hafta pazartesi başlar ve yıl sınırını geçer", () => {
  const week = B.weekDays("2027-01-01", 0);
  assert.equal(week[0], "2026-12-28");
  assert.equal(week[6], "2027-01-03");
  assert.equal(B.weekDays("2027-01-03", 0)[0], "2026-12-28");
  assert.equal(B.weekDays("2027-01-01", 1)[0], "2027-01-04");
});

test("yedek kayıpsız geri yüklenir", () => {
  const cards = [B.makeCard({ company: "IKEA", hook: "Kaybolman planlı", script: "Bir\nİki", notes: "n", date: "2026-12-25", time: "18:00", url: "https://youtu.be/x", stage: "yayinda" })];
  assert.deepEqual(B.parseBackup(B.serialize(cards)), cards);
});

test("bozuk veya yabancı yedek reddedilir", () => {
  for (const text of ["", "{", "null", "[]", '{"cards":[]}', '{"app":"shorts-panosu","version":1,"cards":[{"company":"A","stage":"yok"}]}', '{"app":"shorts-panosu","version":1,"cards":[null]}']) {
    assert.throws(() => B.parseBackup(text), undefined, text);
  }
});

test("yedekte tekrarlanan kimlikler ayrıştırılır, geçersiz tarih boşaltılır", () => {
  const raw = { app: "shorts-panosu", version: 1, cards: [{ id: "x", company: "A", stage: "fikir", date: "2026-02-31" }, { id: "x", company: "B", stage: "fikir" }] };
  const out = B.parseBackup(JSON.stringify(raw));
  assert.notEqual(out[0].id, out[1].id);
  assert.equal(out[0].date, "");
});

test("yalnızca http ve https linkleri kabul edilir", () => {
  assert.equal(B.safeUrl("https://youtu.be/x"), "https://youtu.be/x");
  assert.equal(B.safeUrl("javascript:alert(1)"), "");
  assert.equal(B.safeUrl("youtube"), "");
});
