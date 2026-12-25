# Shorts Üretim Panosu: Tasarım

**Durum:** Sohbette onaylandı (2026-12-25).

## Amaç
"How They Profit?" kanalının videolarını fikirden yayına kadar tek yerde takip etmek.
Kullanıcının panoyu kendi kanalı için kullanacağı varsayılmıştır.

## Onaylanan kapsam
- Tarayıcıda açılan tek sayfa, Türkçe arayüz.
- Dört aşama: Fikir, Senaryo, Kurgu, Yayında.
- Kartta şirket adı, kanca cümlesi, senaryo, notlar, yayın tarihi; yayınlananlarda video linki.
- Kartlar sürüklenerek aşama değiştirir; tıklanınca ayrıntılar açılır.
- Haftalık takvim boş günleri gösterir.
- Veriler tarayıcıda saklanır; yedek dosyası indirilebilir.

## Kapsam dışı
Üyelik, sunucu, YouTube bağlantısı, istatistikler.

## Yaklaşımlar
1. **Tarayıcıda çalışan sade sayfa (seçilen):** kurulum ve hesap gerektirmez; veriler tek tarayıcıda kalır.
2. **Sunuculu uygulama:** cihazlar arası eşitler; üyelik ve barındırma ister, ilk sürüm için ağır.

## Geliştirme kararları (öneri, kullanıcı değiştirebilir)
- Mevcut site gibi düz HTML/CSS/JS, bağımlılık yok; petshop sitesinden ayrı `shorts-panosu/` klasörü.
- Yedek geri de yüklenebilir; geri yükleme mevcut verinin yerine geçmeden önce onay ister. Bozuk dosya veriyi değiştirmez.
- Sürükleme dokunmatikte ve klavyede çalışmadığından ayrıntı penceresinde aşama seçimi de bulunur.
- Hafta pazartesi başlar. Kart silme onay ister.
- Kullanıcı metni sayfaya HTML olarak basılmaz.
