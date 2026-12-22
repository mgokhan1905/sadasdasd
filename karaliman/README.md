# Karaliman 1974

Tarayıcıda çalışan, üç boyutlu açık dünya suç oyunu. Şehir, karakterler, hikâye, müzik ve bütün modeller bu proje için yazıldı; hazır model, doku ya da ses dosyası yok.

## Çalıştırma

ES modülleri kullandığı için dosyayı çift tıklayarak açmak yetmez, yerel sunucu gerekir:

```bash
python3 -m http.server 8000 --directory karaliman
```

Sonra `http://localhost:8000` adresini aç. Derleme adımı yok. Yazı tipleri Google Fonts'tan gelir.

## Kontroller

| Tuş | Yaya | Araçta |
| --- | --- | --- |
| W A S D | Yürü | Gaz, fren, direksiyon |
| Fare | Bak; sağ tuş nişan, sol tuş ateş | Bak |
| E | Araca bin, etkileşim | İn |
| Boşluk | Zıpla | El freni |
| Shift / C | Koş / çömel | |
| F | Yumruk, arkadan sessiz saldırı | |
| R, 1-6, tekerlek | Şarjör, silah seç | |
| Q / T / H / X / V | | Radyo / taksimetre / korna / arkaya bak / kamera |
| M, Esc | Harita, duraklat | Harita, duraklat |

Oyun kolu ve dokunmatik ekran da desteklenir.

## Dosyalar

- `js/main.js`: döngü, oyuncu, kamera, girdi
- `js/missions.js`: 9 görev, mekân ele geçirme, yarış, taksi, dükkân, kayıt
- `js/world.js`: trafik, yayalar, polis, çatışma yapay zekâsı
- `js/city.js`, `js/humans.js`, `js/cars.js`: prosedürel şehir, insan ve araçlar
- `js/render.js`, `js/fx.js`: çizim, gökyüzü, yansıma, efektler
- `js/audio.js`: WebAudio ile üretilen radyo ve sesler
- `js/ui.js`, `js/util.js`: arayüz, matematik ve çarpışma

`vendor/` içinde Three.js bulunur (MIT, `three-LICENSE.txt`).
