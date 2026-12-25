# İki Teker İstanbul

Tarayıcıda çalışan, birebir ölçekli 3B İstanbul bisiklet oyunu (Üsküdar, Kadıköy, Beşiktaş). Three.js 0.180, derleme adımı yok.

Çalıştırma: `python3 -m http.server` ve `http://localhost:8000/istanbul-bisiklet/` (dosyaya çift tıklamak yetmez, `fetch` için sunucu gerekir).

- `js/core.js` veri ve zemin sorguları, `sky.js` ışık ve son işlem, `materials.js` gölgelendiriciler, `world.js` arazi, su, yol, bina
- `js/landmarks.js` simge yapılar, `life.js` ağaç, trafik, yaya, vapur, `bike.js` sürüş, `audio.js` ses, `main.js` oyun döngüsü ve arayüz
- `tools/` veriyi yeniden üretir: `pip install pyarrow numpy scipy shapely pillow`, sonra `1_fetch.py <dizin>` ve `2_prep.py <dizin> data`

Harita: © OpenStreetMap katkıcıları (ODbL), Overture Maps, Microsoft Building Footprints. Yükseklik: Terrain Tiles (AWS Open Data).
Bina yüksekliklerinin çoğu kaynakta yok; çevredeki bilinen kat sayılarından tahmin edilir.
