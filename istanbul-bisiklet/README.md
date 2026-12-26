# İki Teker Karaköy

Tarayıcıda çalışan, birebir ölçekli 3B Karaköy bisiklet oyunu. Three.js 0.180, derleme adımı yok.

Çalıştırma: `python3 -m http.server` ve `http://localhost:8000/istanbul-bisiklet/` (dosyaya çift tıklamak yetmez, `fetch` için sunucu gerekir).

## Ne gerçek, ne kestirim

- Yol, bina tabanı, dükkân adı, tramvay hattı, köprü, sokak eşyası: OpenStreetMap ve Overture. Haritada olmayan eşya konmaz.
- Bina yüksekliği: haritada varsa oradan, yoksa GlobalBuildingAtlas uydu kestirimi × 1,6.
- Çatı rengi: Sentinel-2 yaz ortancası. Arazi: Copernicus DEM. Ağaç yeri ve boyu: Meta/WRI.
- Cephe: 18 gerçek fotoğraftan kesilmiş cepheler. Fotoğrafı olan bina kendi cephesini, diğerleri bu cephelerden birini giyer.
- Elle kurulan yerler: SUB Hotel Karaköy ve bitişiği, Galata Kulesi Meydanı. Taban çizgisi haritadan; kat düzeni, renk, balkon, cumba ve tabelalar fotoğraflardan okundu; bu binalara fotoğraf kaplanmadı. SUB duvar resmi (Leo Lunatic) telifli olduğu için sadeleştirilmiş bir çizimdir.
- SUB Hotel’in içi (lobi ve SUB Pub, bir oda, SuBUP terası): yerleşim, eşya ve renkler otelin kendi sitesindeki fotoğraflardan okundu. Fotoğraf kullanılmadı, her eşya geometriyle kuruldu. Zemin kat ölçüleri bina tabanından ve fotoğraflardan kestirildi; kırmızı koridorun ve merdivenin arkası, odanın kattaki yeri ve teras planı yaklaşıktır. Teras fotoğraflarının tarihi bilinmiyor. Tablolar (Aaron Sharp Goodstone, Leo Lunatic, oda portreleri) sade, özgün çizimlerdir.
- Yaklaşık olanlar: elle kurulan binaların arka yüzleri ve kat yükseklikleri, ağaç türü, tabela rengi, dükkân içi, tramvay boyası, lamba aralığı, uzak camilerin ayrıntıları.
- Canlandırma olanlar: insanlar, araçlar, tramvay seferleri, vapur rotası.

## Kod

- `js/core.js` veri ve zemin sorguları, `sky.js` ışık ve son işlem, `materials.js` gölgelendiriciler, `world.js` arazi, su, yol, bina, `facades.js` cephe ve tabela dokuları
- `js/landmarks.js` simge yapılar, köprü, tramvay; `life.js` ağaç, trafik, yaya, vapur; `bike.js` sürüş; `audio.js` ses; `main.js` oyun döngüsü ve arayüz
- `js/sub.js` SUB Hotel ve komşuları; `js/otel.js` otelin içi: üç kat, kendi lambaları, yansıma haritası ve aynaları; `js/yuru.js` bisikletten inip yürüme, çarpışma, kat geçişi; `js/kule.js` Galata Kulesi Meydanı: binalar, döşeme, bahçe, kafeler
- `js/models.js` paketli insan ve araç modelleri (GPU'da kemik animasyonu), `street.js` sokak eşyaları, `weather.js` yağmur, `jobs.js` simit kuryeliği ve A* yol tarifi
- `data/models*.json`, `data/img/` modeller ve dokular. `tools/modeller/` bunları üretir: `gen.js` ara3d ile üretir, `bake.js` meshoptimizer ile paketler, `join.py` birleştirir.
- `tools/kaynaklar.py` fotoğraf künyelerinden `kaynaklar.html` sayfasını üretir.

## Veriyi yeniden üretmek

`tools/veri/` betikleri boş bir çalışma klasöründen çağrılır (`karakoy/` ve `kw/` ham veri, `kout/` çıktı):

1. `fetch_k.py karakoy`, `fetch_w.py kw`: Overture. `gba.py`, `gbaw.py`: bina yükseklikleri. `s2.py`: çatı renkleri. `karakoy/chm.npz` (Meta/WRI ağaç yüksekliği kesiti) elle hazırlanır. `karakoy/osm.xml` ayrıca OpenStreetMap dışa aktarımından gelir.
2. `kprep.py karakoy kw kout`, ardından `bshop.py karakoy kout`; `kout/` içeriği `data/` klasörüne kopyalanır.
3. Cepheler: `fac.py` fotoğraf köşelerini tutar, `facsr.py` büyütür, `OYUN=<oyun klasörü> pack.py` paketler. Ham fotoğraflar depoda yok; bağlantıları `kaynaklar.html` içinde.

## Kaynaklar

Harita: © OpenStreetMap katkıcıları (ODbL), Overture Maps. Tam liste ve fotoğraf lisansları: `kaynaklar.html`.

İnsan ve araç modelleri: ara3d (MIT) ve MakeHuman verisi (CC0). Kafe eşyaları ve duvar dokuları: Poly Haven (CC0). Sadeleştirme: meshoptimizer (MIT).
The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
