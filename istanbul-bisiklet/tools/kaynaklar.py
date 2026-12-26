# data/facades.json içindeki künyelerden kaynaklar.html üretir. Çalıştırma: python3 tools/kaynaklar.py (istanbul-bisiklet içinden)
import json, html, re, urllib.parse
L = json.load(open('data/facades.json'))['layers']; e = html.escape; seen = {}
for i, l in enumerate(L):
    k = l['k']; u = k['url'].replace('http://', 'https://', 1); seen.setdefault(u, dict(k, i=[]))['i'].append(i)
URL = {'CC BY-SA 4.0': 'by-sa/4.0', 'CC BY-SA 3.0': 'by-sa/3.0', 'CC BY-SA 2.0': 'by-sa/2.0', 'CC BY-SA 2.5': 'by-sa/2.5', 'CC BY 4.0': 'by/4.0', 'CC BY 3.0': 'by/3.0', 'CC BY 2.0': 'by/2.0', 'CC BY 2.5': 'by/2.5'}
def lic(s):
    s = re.sub(r'^GFDL.*/CC-BY-SA-3.0', 'CC BY-SA 3.0', s)
    m = re.search(r'(https?://creativecommons\.org/[^)\s]+)', s); ad = re.sub(r'\(https?:.*', '', s).strip(); ad = {'Attribution License': 'CC BY 2.0', 'Attribution-ShareAlike License': 'CC BY-SA 2.0'}.get(ad, ad); u = m[1].replace('http://', 'https://') if m else URL.get(ad) and f'https://creativecommons.org/licenses/{URL[ad]}/'
    return f'<a href="{e(u)}">{e(ad)}</a>' if u else e(ad)
def ad(k):
    t = k.get('ad') or ''; t = re.sub(r'^File:|\.jpe?g$', '', t, flags=re.I).strip(); return urllib.parse.unquote_plus(t) or 'Adsız fotoğraf'
row = ''.join(f'<li><img src="data/cephe/{k["i"][0]}.webp" alt="" loading="lazy" width="96" height="96"><div><a href="{e(u)}">{e(ad(k))}</a><br>{e(k["yazar"])}, {lic(k["lisans"])}</div></li>' for u, k in seen.items())
ref = ''.join(f'<li><div><a href="{e(k["url"].replace("http://", "https://", 1))}">{e(ad(k))}</a><br>{e(k["yazar"])}, {lic(k["lisans"])}</div></li>' for k in json.load(open('tools/kule_foto.json')))
open('kaynaklar.html', 'w').write(f'''<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8"><title>İki Teker Karaköy kaynakları</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>:root{{color-scheme:light}}body{{margin:0;background:#f6f0e2;color:#14243a;font:17px/1.55 Overpass,"Trebuchet MS",sans-serif}}main{{max-width:860px;margin:auto;padding:32px 20px 64px}}h1{{font-size:clamp(30px,6vw,46px);line-height:1.05;margin:18px 0 10px;text-wrap:balance}}h2{{font-size:23px;margin:38px 0 8px}}a{{color:#0f4c93}}p,dd{{max-width:68ch}}ul{{list-style:none;padding:0;margin:16px 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,360px),1fr));gap:16px}}li{{display:flex;gap:14px;align-items:flex-start;font-size:15px;line-height:1.4;overflow-wrap:anywhere}}img{{border-radius:4px;flex:none;object-fit:cover}}dt{{font-weight:700;margin-top:14px}}dd{{margin:0}}</style></head>
<body><main><a href="index.html">Oyuna dön</a><h1>İki Teker Karaköy kaynakları</h1>
<p>Oyundaki harita, yükseklik ve cepheler aşağıdaki açık kaynaklardan gelir.</p>
<h2>Cephe fotoğrafları</h2>
<p>{len(seen)} fotoğraf Karaköy, Galata ve Tophane’de çekildi. Her birinden cephe kesildi, perspektifi düzeltildi, ışığı dengelendi ve Real-ESRGAN ile büyütüldü. İşlenmiş görseller, fotoğrafın kendi lisansıyla paylaşılır. Fotoğrafı bulunmayan binalar, bu cephelerden birini giyer.</p>
<ul>{row}</ul>
<h2>Elle kurulan yerler</h2>
<p>Galata Kulesi Meydanı’ndaki binalar şu fotoğraflara bakılarak modellendi. Bu binaların yüzüne fotoğraf kaplanmadı.</p>
<ul>{ref}</ul>
<p>SUB Hotel Karaköy için bakılan sayfalar: <a href="https://www.subkarakoy.com/">subkarakoy.com</a> ve <a href="https://www.cornucopia.net/guide/listings/hotels/sub-karakoy/">Cornucopia</a>. Otelin içi için sitenin <a href="https://www.subkarakoy.com/gallery">galeri</a>, <a href="https://www.subkarakoy.com/sub-pub">SUB Pub</a>, <a href="https://www.subkarakoy.com/accommodation">konaklama</a> ve <a href="https://www.subkarakoy.com/events">etkinlik</a> sayfalarındaki fotoğraflara bakıldı; hiçbiri oyuna kopyalanmadı. Duvar resmi Leo Lunatic’in, lobideki tablolar Aaron Sharp Goodstone’un eseridir; oyundakiler, yerlerini gösteren sade çizimlerdir.</p>
<h2>Harita ve ölçüm</h2><dl>
<dt>OpenStreetMap</dt><dd>Yollar, binalar, dükkân adları, tramvay, köprü ve sokak eşyaları. © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap katkıcıları</a>, ODbL. Türetilmiş harita verisi de ODbL ile paylaşılır.</dd>
<dt>Overture Maps</dt><dd>Bina ve yer verisi. <a href="https://docs.overturemaps.org/attribution/">Overture Maps Foundation</a>.</dd>
<dt>GlobalBuildingAtlas</dt><dd>Uydudan kestirilmiş bina yükseklikleri. Bilinen yüksekliklerle karşılaştırılıp 1,6 ile çarpıldı. <a href="https://github.com/zhu-xlab/GlobalBuildingAtlas">Zhu ve ark., TU München</a>.</dd>
<dt>Copernicus DEM</dt><dd>Arazi yüksekliği. © DLR e.V. 2010–2014 ve © Airbus Defence and Space GmbH 2014–2018, Copernicus kapsamında Avrupa Birliği ve ESA tarafından sağlanmıştır; tüm hakları saklıdır.</dd>
<dt>Copernicus Sentinel-2</dt><dd>Çatı renkleri. Değiştirilmiş Copernicus Sentinel verisi içerir, 2024 ve 2025.</dd>
<dt>Meta ve WRI ağaç yüksekliği</dt><dd>Ağaçların yeri ve boyu. High Resolution Canopy Height Maps, Meta ve World Resources Institute, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</dd></dl>
<h2>Modeller ve yazılım</h2><dl>
<dt>İnsan ve araçlar</dt><dd>ara3d (MIT) ve MakeHuman verisi (CC0).</dd>
<dt>Dokular ve eşyalar</dt><dd><a href="https://polyhaven.com">Poly Haven</a>, CC0.</dd>
<dt>Hareket</dt><dd>The data used in this project was obtained from <a href="http://mocap.cs.cmu.edu">mocap.cs.cmu.edu</a>. The database was created with funding from NSF EIA-0196217.</dd>
<dt>Yazılım</dt><dd>three.js (MIT), meshoptimizer (MIT), Real-ESRGAN (BSD 3-Clause).</dd></dl>
</main></body></html>''')
print(len(seen), sorted({l['k']['lisans'] for l in L}))
