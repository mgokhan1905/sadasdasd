# Sahil Halkası GP

Tarayıcıda çalışan 3D araba yarışı. `index.html` dosyasına çift tıkla, kurulum gerekmez (yalnızca yazı tipi internetten gelir). Güncel Chrome, Edge, Firefox veya Safari ve WebGL 2 gerekir.

**Tuşlar:** W A S D / oklar sürüş, Boşluk el freni, Shift nitro, Q / E manuel vites (menüden açılır), C kamera, V arkaya bak, R piste dön, P fotoğraf modu, H göstergeleri gizle, M müzik, F kare hızı, Esc duraklat. Oyun kolu ve dokunmatik desteklenir. Nitro, drift ve rüzgâr gölgesiyle daha hızlı dolar.

**Modlar:** yarış, dört yarışlık şampiyona (puanlar tarayıcıda saklanır), hayaletle zamana karşı, serbest sürüş. Yol çizgisi ve denge kontrolü menüden kapatılabilir.

**Tekrar:** yarış sonunda ya da duraklatınca "Tekrarı izle". Boşluk oynat/durdur, C kamera, sol/sağ ok 5 saniye, yukarı/aşağı ok sürücü, Esc kapat.

**4K:** menüde Grafik → 4K. Görüntü her ekranda 3840 piksel genişlikte üretilir; sahne daha düşük çözünürlükte çizilip önceki karelerle 4K'ya tamamlanır (zamansal üst örnekleme). Güçlü ekran kartlarında kendiliğinden seçilir. F tuşu kare hızını ve gerçek çözünürlüğü gösterir.

Oyun yavaşsa menüden Grafik ayarını düşür. Çözünürlük zaten kare hızına göre kendini ayarlar.

## Dosyalar

| Dosya | İçerik |
|---|---|
| `js/core.js` | Yardımcılar, kalite ayarları, ortak gölgelendirici parçaları (sis, gölge, lamba) |
| `js/sky.js`, `js/post.js` | Gökyüzü ve bulutlar; zamansal üst örnekleme (4K), keskinleştirme, bloom, SSAO, hareket bulanıklığı, pozlama |
| `js/track.js`, `js/terrain.js`, `js/road.js`, `js/props.js` | Pist, arazi, asfalt, köprü, tribün, çevre |
| `js/flora.js`, `js/water.js`, `js/fx.js` | Ağaç ve çim, deniz, duman, yağmur, lastik izi |
| `js/car.js`, `js/physics.js` | Araba görseli; sürüş fiziği ve rakip sürücüler |
| `js/audio.js`, `js/hud.js`, `js/extra.js`, `js/main.js` | Sentez ses, göstergeler, tekrar, yol çizgisi, tanıtım çekimi, oyun akışı |
| `tools/` | Modelleri ve dokuları `assets/` içine paketleyen betikler |

## Lisanslar

- Araba: "Car Concept", Darmstadt Graphics Group GmbH, Unity Fan'ın CC0 modelinden; Khronos glTF Sample Assets, **CC BY 4.0**. Logolar kaldırıldı, ağ sadeleştirildi, malzemeler yeniden yazıldı.
- Ağaçlar ve zemin dokuları: [ez-tree](https://github.com/dgreenheck/ez-tree), Daniel Greenheck, MIT.
- [meshoptimizer](https://github.com/zeux/meshoptimizer), MIT (`vendor/meshopt.ref.js`: WebAssembly kapalıysa kullanılan yedek).
- [three.js](https://threejs.org), MIT.
