# Karaliman 1974

Tarayıcıda çalışan, üç boyutlu açık dünya suç oyunu. Şehir, araçlar, silahlar, hikâye, müzik ve sesler bu proje için yazıldı. İnsan modelleri MakeHuman verisinden, yürüyüşler CMU hareket kayıtlarından, ağaç ve zemin dokularının bir kısmı CC0 (kamu malı) resimlerden üretildi. Şehir planı Bursa Görükle'dir: harita verisi © OpenStreetMap katkıcıları (ODbL), Overture Maps Foundation 2026-12-16.0; ayrıntı aşağıda.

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
| Fare | Bak; sağ tuş nişan (yumrukta blok), sol tuş ateş (yumrukta dört vuruşluk dizi) | Bak |
| E | Araca bin, etkileşim | İn |
| Boşluk | Zıpla, alçak siperin üstünden atla | El freni |
| Shift / C | Koş, siperden çık / siper al, siper yoksa çömel | |
| F | Vur, arkadan sessizce alt et | |
| R, 1-6, tekerlek | Şarjör, silah seç | |
| Dürbünde | Nişancı tüfeğiyle sağ tuş dürbünü açar; tekerlek yakınlaştırır, Shift nefesi tutar | |
| X / Z | Islık çal / taş at (ses çıkarır, ampul kırar) | |
| Q / T / H / X / V | | Radyo / taksimetre / korna / arkaya bak / kamera |
| G | Kemal’in adamlarını çağır | |
| B / N | Foto modu / son 12 saniyenin tekrarı | Foto modu / tekrar |
| J | Görükle Postası'nı oku | |
| M, Esc | Harita, duraklat | Harita, duraklat |

Siperdeyken A ve D kenara kaydırır. Sağ tuş siperden çıkıp nişan alır, yalnız sol tuş kör ateş eder. Düşman yumruğu gelirken tam zamanında blok yaparsan açığı kalır ve sonraki vuruşun ağır olur.

Teknede aynı tuşlar geçer: W gaz, S tornistan, A ve D dümen, Boşluk sert dönüş. İnmek için iskeleye ya da kumsala yanaş. Trenin çatısındayken alçak kirişlerde C ile eğil.

Oyun kolu ve dokunmatik ekran da desteklenir.

## Grafik

Ayarlar'da Düşük, Orta, Yüksek ve 4K var. 4K yalnız bilgisayarda çıkar: görüntü 3840x2160 piksel (başka oranlı ekranda aynı piksel sayısı) çizilir, kare hızı düşerse çözünürlük kendiliğinden azalır. Otomatik ayar en çok Yüksek'e çıkar, 4K elle seçilir; oyun ağırlaşırsa birkaç saniyede kendini uydurur. Ekran kartı kullanılamıyorsa menüde uyarı çıkar.

## Modlar

- **Hikâye**: beş bölüm, 26 görev. Beşinci bölümde (Konsey’in sonu) önceki bütün kararlar kimin yanında durduğunu belirler; üç ayrı sonu vardır. İkinci bölüm ortakların sadakatine, üçüncü bölüm soygun planına, köyde geçen dördüncü bölüm kırdaki eski kararlarına göre değişir.
- **Uzun Gece**: ana menüden girilen, rastgele işlerden kurulu dayanma modu. Hikâye kaydına dokunmaz.
- **Serbest şehir**: haraç noktaları, ortaklar, karşı baskınlar, sokak olayları, tanıklar, hikâyeli taksi müşterileri, gazino, yarışlar, kendi taksi durağın, semtlerin hafızası ve gazete.
- **Görükle**: şehir, Bursa Görükle'nin gerçek sokak planıdır; sokak, meydan ve park adları haritada ve ekranda görünür. Çevresi sıkıştırılmış ve kurgudur: Uludağ, gölet, Hasanağa Köyü, Uluabat kıyısı, fener ve Gölyazı. Mini harita ve tam harita hepsini gösterir; haritada tıklanan yere kır yollarından da rota çizilir.
- **Yaşayan kır**: koyun ve keçi sürüleri, leylekler, yağmursuz akşamlarda köy düğünü (16.30'dan sonra), sabahları plajda balık pazarı (5.30 ile 10.30 arası) ve sabah sisi.
- **Mahalleni kur**: atölyenin önündeki panodan on bir iş yaptırılır (taş döşeme, cephe boyası, ağaç, ışık, çeşme, duvar resmi, park, fırın, çay bahçesi, çiçekçi, kitaplık). Dükkânlar kasaya para bırakır; hepsi bitince akşamları şenlik kurulur.
- **Trio Meydan**: Görükle'deki gerçek yaşam merkezinin birebir ölçekli modeli. Üç bloğun, spor kulübünün, halı sahanın ve merdivenin izleri OpenStreetMap'ten; havuzlar, pub bahçeleri ve cepheler uydu görüntüsü ile fotoğraflardan alındı, yön gerçektir. Gerçek koordinatı oyun adasında göle düştüğü için şehrin hemen doğu çıkışında, Fener Yolu ile Atatürk Caddesi'nin dönel kavşağında durur; arazi ve yol ona göre açıldı. Caddeden merdivenle meydana inilir; üst kat galerisi de gezilir. Kat yükseklikleri, iç düzenler ve Kaygısız'ın kapısı yaklaşıktır, yayımlanmış plan bulunamadı. İçki söyleyince barmen bardağı koyar, Kemal eliyle alıp içer; bardak elde gezilir, **E** ile yudumlanır. BAMM!'de bahçe, bar, ışıklı pist ve DJ; Radyo Pub'da bar, dart ve müzik kutusu; Kaygısız Meyhane'de sofra ve fasıl; Sosyo Pub'da bar, bilardo ve yirmi bir vardır. Çok içince görüntü sallanır, kahve veya çorba ayıltır.
- **Gaga Game**: şehrin güneydoğusundaki oyun salonu. Konsol futbolu, yarış simülatörü, Gaga Sahne'de karaoke, dörtleme (kutu oyunu), canlı maç ekranı ve büfe vardır.
- **Ev ve garaj**: ikinci görevden sonra şehirde bir daire ve köyde bir taş ev satılıktır; dördüncü bölüm köy evini kazandırır. Eve dokuz eşya alınır, garajına araba ya da motosiklet konur. Garajın önünde her arabaya boya, jant ve motor işi yapılır.
- **Motosiklet**: Rüzgâr 350 ve Kurye 125. Virajda yatar, sert çarpmada sürücüsünü düşürür; dağdan kıyıya kendi iniş yarışı vardır.
- **Esnaf**: kıraathane, berber, lokanta, terzi ve sahafa girilir. Her birinin kendi hizmeti, sohbeti ve kalıcı sonucu olan iki küçük hikâyesi vardır; ikincisi ilki bitince açılır ve oradaki seçimi hatırlar. İkinci görevden sonra haritada görünürler.
- **İki kişi**: ana menüden, dört harfli oda koduyla. Gece trenini birlikte soyma ya da taksi yarışı. Yayındaki sayfada claude.ai canlı odasını, yerelde aynı tarayıcının iki sekmesini kullanır. Hikâye kaydına dokunmaz.
- **Ada ve deniz**: üçüncü bölümde açılır. Balıkçılık, dalış ve batıklar, tekne geliştirme, tekne yarışları, köylülerin işleri, fırtına, dört çeşit kaçak sefer, hikâye bitince yeni planla tekrarlanabilen tren soygunu.

## Dosyalar

- `js/main.js`: döngü, oyuncu, kamera, girdi
- `js/missions.js`: birinci bölüm, mekân ele geçirme, yarış, taksi, dükkân
- `js/bolum2.js`, `js/gece.js`: ikinci bölüm, Uzun Gece
- `js/deniz.js`: balık, dalış, batıklar, tekne geliştirme ve yarışları, köylü işleri
- `js/gizli.js`: yetenekler, silah parçaları, ışık söndürme, ıslık ve taş, beden saklama, kılık, zırhlı, nişancı ve köpek
- `js/durbun.js`: nişancı tüfeğinin dürbünü
- `js/ses.js`: seslendirme (cihazın Türkçe sesi, istenirse Claude sesi)
- `js/ortak.js`: iki kişilik oyun, oda ve durum eşitleme
- `js/kayit.js`, `js/ayar.js`, `js/dokunma.js`: bulut kaydı, ayarlar, dokunmatik
- `js/bolum3.js`, `js/ada.js`, `js/tren.js`: üçüncü bölüm; Gölyazı, tekneler ve kaçak seferler; gece treni
- `js/hafiza.js`, `js/durak.js`: semtlerin hafızası ve gazete; taksi durağı işletmesi
- `js/hayat.js`: ortaklar, tanıklar, sokak olayları, mekân kadroları, kumar, hikâyeli yolcular
- `js/dukkan.js`, `js/yan.js`, `js/yan2.js`: girilebilir dükkânlar ve hizmetleri; esnafın küçük hikâyeleri
- `js/ogren.js`: açılış sahnesi, duruma göre ipuçları, görev arası yönlendirme
- `js/mekan.js`, `js/sokak.js`: gazino, banka, atölye ve vapur; tramvay, kulübeler, kuşlar
- `js/foto.js`: foto modu ve tekrar kamerası
- `js/world.js`: trafik, yayalar, polis, çatışma yapay zekâsı
- `js/combat.js`: siper, atlama, yumruk dizisi, sessiz alt etme, araca biniş
- `js/anim.js`: yürüyüş ve el IK'sı, yüz ifadesi, isabet tepkisi, fizikli düşme, silah modelleri
- `js/hareket.js`: gerçek yürüme ve koşma kayıtlarından çıkarılmış eğriler (`arac/hareket.py`)
- `js/silah.js`: silah modelleri
- `js/zemin.js`, `doku/`: yollar, kaldırımlar, çimen, deniz (`arac/doku.py`); `js/cim.js`: çimen yaprakları
- `js/agac.js`, `agac/`: ağaç üreticisi ve yaprak, kabuk dokuları (`arac/agac.py`)
- `js/kiyi.js`: adanın kıyısı, dağları, gölü ve kır yolları (yalnız hesap); `js/kir.js`: arazi, köprü, köy, bitkiler ve kır trafiği
- `js/kiris.js`: kırın işleri (köy ve kumsal kalabalığı, benzinlik, zirve yarışı, rüzgâr çanları, dört hikâye)
- `js/bolum5.js`: beşinci bölüm; `js/mahalle.js`: Mahalleni kur; `js/trioyer.js`: Trio Meydan planı, `js/triobina.js`: yapıları, `js/trio.js`: pubları; `js/gaga.js`: Gaga Game
- `js/bolum4.js`: dördüncü bölüm; `js/evim.js`: evler, eşya, garaj ve atölye; `js/yasayan.js`: sürüler, leylekler, düğün, balık pazarı, sis
- `js/motor.js`, `js/binici.js`: motosiklet geometrisi ve fiziği; sürücünün duruşu ve düşüşü
- `js/city.js`: prosedürel şehir; `js/cars.js`: araç sürüşü, boya ve hasar; `js/govde.js`: kaporta, kabin içi ve teker geometrisi
- `js/insan.js`, `insan/`: gerçekçi insan modelleri (yüz, saç, kıyafet parçaları ve dokular); `js/humans.js`: kişilerin görünüşü ve dosyalar inmezse kullanılan yedek modeller
- `js/bina.js`: binalar (cumba, balkon, silme, çatı, köşk, depo) ve yalnız yakında çizilen kabartma parçalar
- `arac/`: insan dosyalarını MakeHuman verisinden üreten betikler (oyun için gerekmez)
- `js/render.js`, `js/fx.js`: çizim, gökyüzü, yansıma, efektler
- `js/audio.js`: WebAudio ile üretilen radyo ve sesler
- `js/ui.js`, `js/util.js`: arayüz, matematik ve çarpışma

`vendor/` içinde Three.js bulunur (MIT, `three-LICENSE.txt`).

İnsan modelleri MakeHuman topluluğunun CC0 (kamu malı) verisinden üretildi (`insan/LISANS.txt`): Data Collection AB, Joel Palmius, Jonas Hauquier; kıyafet ve saçlarda Margaret Toigo, Elvaerwyn, culturalibre, RehmanPolanski ve diğerleri.

Yürüme ve koşma hareketleri: The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. (`ara3d` paketi üzerinden, MIT.)

Çimen, toprak ve parke fotoğrafları: ambientCG (CC0): Grass 004, Ground 037, Paving Stones 070. Asfalt, beton, kaya ve su dokuları `arac/doku.py` ile üretildi.

Ağaç dokuları `webgpu-trees` paketinden (resimler CC0 1.0): çınar kabuğu ambientCG Bark 009; çınar, çam, selvi ve hurma yaprakları ile diğer kabuklar o paketin yapay zekâyla üretilip kamu malı bırakılmış resimleridir.

## Görükle haritasını yeniden üretmek

`js/gorukle.js` elle yazılmaz; `arac/gorukle/` içindeki betikler Overture Maps açık verisinden üretir (Python; pyarrow, numpy ve shapely gerekir). `veri.py` ile `yol`, `alan` ve `bina` katmanları `arac/gorukle/veri/` klasörüne indirilir, sonra o klasörde `1_sokak.py`, `2_ada.py` ve `3_yapi.py` sırayla çalıştırılır. Bu veriden türeyen dosya ODbL lisansına tabidir.
