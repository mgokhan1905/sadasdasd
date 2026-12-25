# Shorts Üretim Panosu: Uygulama Planı

**Belge:** `docs/superpowers/specs/2026-12-25-shorts-panosu-design.md`

**Kısıtlar:** Bağımlılık yok; `file://` ile açılabilmeli (bu yüzden ES modülü kullanılmaz); petshop dosyaları değişmez.

- [x] **1. Pano kuralları** `shorts-panosu/board.js`, test `shorts-panosu/board.test.js`
  - `makeCard(fields)`, `moveCard(cards, id, stage, beforeId)`, `weekDays(iso, offset)`, `serialize(cards)`, `parseBackup(text)`, `safeUrl(text)`
  - Çalıştır: `node --test shorts-panosu/board.test.js`
- [x] **2. Arayüz** `shorts-panosu/index.html`, `styles.css`, `app.js`
  - Pano, haftalık takvim, ayrıntı penceresi, sürükleme, saklama, yedekleme
- [x] **3. Tarayıcıda doğrulama:** ekleme, sürükleme, yenileme, yedek indirme/yükleme, silme, mobil görünüm

**Özellikle kontrol edilecekler:** bozuk yedek veriyi değiştirmez; kaydedilmemiş senaryo uyarısız kapanmaz; `javascript:` linki açılmaz; HTML içeren metin düz yazı görünür; yıl sınırındaki hafta doğru hesaplanır.
