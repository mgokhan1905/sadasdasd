# Zemin ve su dokuları: asfalt, beton ve su burada üretilir; çim, toprak ve parke ambientCG'nin CC0 fotoğraflarıdır.
# Kullanım: python3 arac/doku.py <ambientCG klasörü> <çıktı klasörü>
# Her katman iki dosya: z<n>.jpg renk, n<n>.jpg = (eğim x, eğim z, yükseklik)
import sys, os
import numpy as np
from PIL import Image
G, O = sys.argv[1], sys.argv[2]; N = 1024; r = np.random.default_rng(1974)
fx = np.fft.fftfreq(N)[None, :] * N; fy = np.fft.fftfreq(N)[:, None] * N; F = np.hypot(fx, fy)
def bant(lo, hi, us=0.):  # dikişsiz gürültü: yalnız lo..hi dalga sayıları
    w = np.exp(-(np.log2(np.maximum(F, .5) / np.sqrt(lo * hi)) / (np.log2(hi / lo) * .5)) ** 2) * np.maximum(F, 1) ** us
    a = np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * w).real; return (a - a.mean()) / a.std()
def bulan(a, s): return np.fft.ifft2(np.fft.fft2(a) * np.exp(-(F / N * s) ** 2 * 19.7)).real
def tas(n):  # dikişsiz Voronoi: en yakın iki uzaklık ve hücre numarası
    g = int(np.sqrt(n)); c = N / g; px = (np.arange(g)[None, :] + r.random((g, g))) * c; py = (np.arange(g)[:, None] + r.random((g, g))) * c
    Y, X = np.mgrid[0:N, 0:N].astype(np.float32); ix = (X / c).astype(int); iy = (Y / c).astype(int); d1 = np.full((N, N), 1e9, np.float32); d2 = d1.copy(); no = np.zeros((N, N), int)
    for j in range(-2, 3):
        for i in range(-2, 3):
            a, b = (ix + i) % g, (iy + j) % g; dx = np.abs(px[b, a] - X); dy = np.abs(py[b, a] - Y); dx = np.minimum(dx, N - dx); dy = np.minimum(dy, N - dy); d = np.hypot(dx, dy).astype(np.float32)
            y = d < d1; d2 = np.where(y, d1, np.minimum(d2, d)); no = np.where(y, b * g + a, no); d1 = np.where(y, d, d1)
    return d1 / c, d2 / c, no
def yaz(i, renk, h, k):  # h: yükseklik (0-1), k: eğim çarpanı
    Image.fromarray(np.uint8(np.clip(renk, 0, 1) * 255 + .5)).save(f'{O}/z{i}.jpg', quality=88, subsampling=0)
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; n = np.sqrt(gx * gx + gy * gy + 1); h = (h - h.min()) / np.ptp(h)
    Image.fromarray(np.uint8(np.clip(np.stack([.5 - gx / n * .5, .5 - gy / n * .5, h], -1), 0, 1) * 255 + .5)).save(f'{O}/n{i}.jpg', quality=90, subsampling=0)
S = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
gri = lambda v, t=(1, 1, 1): np.stack([v * q for q in t], -1)
# 0 asfalt: 1,5 m karo; iri mıcır, araya ince mıcır, zift
d1, d2, no = tas(150 * 150); e1, e2, mo = tas(330 * 330); q = r.random(no.max() + 1)[no]; q2 = r.random(mo.max() + 1)[mo]; ust = S(.42, .5, q + bant(3, 12) * .05)
b = S(.04, .3, d2 - d1) * ust; i2 = S(.05, .35, e2 - e1); h = np.maximum(b * (.62 + .38 * q), i2 * .5 * (.5 + .5 * q2)) + bant(60, 300) * .03
v = .27 + b * (.12 + .3 * (q - .5) ** 1) + (1 - b) * i2 * (q2 - .4) * .16 + bant(2, 10) * .012 + bant(150, 480) * .02; ton = r.random(no.max() + 1)[no] * b
yaz(0, np.stack([v + ton * .035, v + ton * .018, v + .012 - ton * .02], -1), bulan(h, 1.4), 3.2)
# 1 beton: 2 m karo; mala izi, gözenek, lekeler
g = S(2.5, 3.4, bant(60, 200)); ince = bant(120, 500); h = .6 + bant(4, 30) * .05 + ince * .035 - g * .5; v = .56 + bant(2, 8) * .025 + bant(8, 60) * .02 + ince * .022 - g * .16 + S(2.2, 3, bant(150, 420)) * .12
yaz(1, gri(v, (1.02, 1, .955)), bulan(h, 1.2), 2.6)
# 2-4 fotoğraf katmanları
for i, ad in ((2, 'grass'), (3, 'ground'), (4, 'paving')):
    c = Image.open(f'{G}/{ad}-color.jpg').convert('RGB'); c.save(f'{O}/z{i}.jpg', quality=90, subsampling=0); n = np.asarray(Image.open(f'{G}/{ad}-normal.jpg').convert('RGB')) / 255.; l = np.asarray(c.convert('L')) / 255.; l = (l - np.quantile(l, .02)) / np.ptp(np.quantile(l, [.02, .98]))
    Image.fromarray(np.uint8(np.clip(np.stack([n[..., 0], 1 - n[..., 1], n[..., 2] ** 3 * .6 + l * .4 if i == 4 else l], -1), 0, 1) * 255 + .5)).save(f'{O}/n{i}.jpg', quality=90, subsampling=0)
# 5 su: rüzgâr yönünde dalga tayfı; renk katmanı = köpük
ya = np.arctan2(fy, fx); w = np.where(F > 0, np.maximum(F, 1) ** -1.75, 0) * (np.abs(np.cos(ya - .5)) ** 2 * .85 + .15) * (1 - np.exp(-(F / 3) ** 4)) * np.exp(-(F / 190) ** 2)
h = np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * w).real; h = (h - h.mean()) / h.std(); h = h + .16 * (h * h - 1)
d1, d2, _ = tas(34 * 34); e1, e2, _ = tas(90 * 90); m = S(-1.1, 1.3, bant(2, 14)); k = (1 - S(.0, .22 + .3 * m, d2 - d1)) * .75 + (1 - S(0, .3, e2 - e1)) * .5 * m; k = np.clip(bulan(k, 1.6) * (.35 + .9 * m), 0, 1)
yaz(5, gri(k), h, 5.5)
# 6 kaya: 7,5 m karo; yatay tabakalı, kırıklı sırtlar
def yatay(lo, hi, o):  # yatayda uzamış gürültü
    E = np.hypot(fx * o, fy); w = np.exp(-(np.log2(np.maximum(E, .5) / np.sqrt(lo * hi)) / (np.log2(hi / lo) * .5)) ** 2); a = np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * w).real; return a / a.std()
def kay(a, dx, dy):  # dikişsiz eğip bükme
    Y, X = np.mgrid[0:N, 0:N]; X = (X + dx) % N; Y = (Y + dy) % N; i = X.astype(int) % N; j = Y.astype(int) % N; f = X - np.floor(X); g = Y - np.floor(Y); a1 = a[j, i] * (1 - f) + a[j, (i + 1) % N] * f; a2 = a[(j + 1) % N, i] * (1 - f) + a[(j + 1) % N, (i + 1) % N] * f; return a1 * (1 - g) + a2 * g
h = np.zeros((N, N)); gen = 1.
for o, (lo, hi) in enumerate([(2, 5), (5, 11), (11, 24), (24, 52), (52, 110), (110, 230)]):
    a = 1 - np.abs(yatay(lo, hi, 1.9 if o < 3 else 1.2)) * .8; h += gen * np.clip(a, -.6, 1); gen *= .56
h = kay(h, bant(2, 5) * 13, bant(2, 5) * 16); h = (h - h.mean()) / h.std(); bas = np.floor(h * 1.6 + bant(20, 60) * .1) / 1.6; h = h * .6 + bas * .4  # basamaklı kırılma
oy = h - bulan(h, 14); o2 = h - bulan(h, 60); v = .47 + np.clip(oy, -1.2, .8) * .085 + np.clip(o2, -2, 2) * .035 + bant(150, 480) * .022 + bant(2, 6) * .02; pas = S(.5, 1.9, bant(2, 8)) * S(-.8, .6, h); lk = S(1.3, 2.1, bant(16, 60) + h * .3)
yaz(6, np.stack([v + pas * .06 + lk * .05, v - .012 + pas * .015 + lk * .055, v - .045 - pas * .03 + lk * .02], -1), bulan(h, 1.6), 1.9)
print(sum(os.path.getsize(f'{O}/{f}') for f in os.listdir(O)) // 1024, 'KB')
