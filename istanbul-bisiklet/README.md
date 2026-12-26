# İki Teker İstanbul

Tarayıcıda çalışan, birebir ölçekli 3B İstanbul bisiklet oyunu (Üsküdar, Kadıköy, Beşiktaş). Three.js 0.180, derleme adımı yok.

Çalıştırma: `python3 -m http.server` ve `http://localhost:8000/istanbul-bisiklet/` (dosyaya çift tıklamak yetmez, `fetch` için sunucu gerekir).

- `js/core.js` veri ve zemin sorguları, `sky.js` ışık ve son işlem, `materials.js` gölgelendiriciler, `world.js` arazi, su, yol, bina
- `js/landmarks.js` simge yapılar, `life.js` ağaç, trafik, yaya, vapur, `bike.js` sürüş, `audio.js` ses, `main.js` oyun döngüsü ve arayüz
- `js/models.js` paketli insan ve araç modelleri (GPU'da kemik animasyonu), `street.js` sokak eşyaları, trafik ışıkları, kafeler, `weather.js` yağmur, `jobs.js` simit kuryeliği ve A* yol tarifi
- `data/models*.json`, `data/img/` modeller ve dokular. `tools/modeller/` bunları üreten betikler: `gen.js` ara3d ile üretir, `bake.js` meshoptimizer ile sadeleştirip paketler, `join.py` birleştirir. Betikler ara3d, three ve meshoptimizer paketlerini yan klasörlerde bekler.
- `tools/` veriyi yeniden üretir: `pip install pyarrow numpy scipy shapely pillow`, sonra `1_fetch.py <dizin>` ve `2_prep.py <dizin> data`

Harita: © OpenStreetMap katkıcıları (ODbL), Overture Maps, Microsoft Building Footprints. Yükseklik: Terrain Tiles (AWS Open Data).
Bina yüksekliklerinin çoğu kaynakta yok; çevredeki bilinen kat sayılarından tahmin edilir.

İnsan ve araç modelleri: ara3d (MIT) ve MakeHuman verisi (CC0). Kafe eşyaları ve duvar dokuları: Poly Haven (CC0). Sadeleştirme: meshoptimizer (MIT).
The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
