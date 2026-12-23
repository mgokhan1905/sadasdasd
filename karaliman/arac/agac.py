# Ağaç dokuları: webgpu-trees paketinin CC0 yaprak ve kabuk resimlerinden dal kartları derler.
# Kullanım: python3 arac/agac.py <webgpu-trees/assets> <çıktı klasörü>
# a<n>.webp renk+saydamlık, b<n>.jpg eğim. 0-1 çınar, 2 fıstık çamı, 3 selvi, 4 hurma; 5 çınar, 6 çam, 7 selvi, 8 hurma kabuğu
import sys, os, math
import numpy as np
from PIL import Image
A, O = sys.argv[1], sys.argv[2]; N = 1024; r = np.random.default_rng(74)
ac = lambda n, m: Image.open(f'{A}/{n}.{m}.avif').convert('RGBA')
def parcala(ad, kut):  # yaprak sayfasını tek tek yapraklara böler; taban = en alttaki dolu nokta
    c, n = ac(ad, 'albedo'), ac(ad, 'normal').convert('RGB').resize(ac(ad, 'albedo').size); L = []
    for k in kut:
        a = np.asarray(c.crop(k)).astype(np.float32) / 255; m = np.asarray(n.crop(k)).astype(np.float32) / 255 * 2 - 1; ys, xs = np.nonzero(a[..., 3] > .5); y = ys.max(); L.append((np.dstack([a, m[..., :2]]), (xs[ys > y - 4].mean(), y)))
    return L
def bos(): d = np.zeros((N, N, 6), np.float32); return d
def koy(d, sp, pos, aci, olc, ton=1., sik=1.):  # aci: 0 yukarı, artı = sağa yatık; sik: enine kısaltma
    a, (bx, by) = sp; R = int(max(a.shape) * olc * 1.5) + 2; x0, y0 = int(pos[0]) - R, int(pos[1]) - R; Y, X = np.mgrid[y0:y0 + 2 * R, x0:x0 + 2 * R].astype(np.float32); X -= pos[0]; Y -= pos[1]; c, s = math.cos(aci), math.sin(aci)
    u = (X * c + Y * s) / (olc * sik) + bx; v = (-X * s + Y * c) / olc + by; ok = (u >= 0) & (v >= 0) & (u < a.shape[1] - 1.01) & (v < a.shape[0] - 1.01) & (Y + pos[1] >= 0) & (Y + pos[1] < N) & (X + pos[0] >= 0) & (X + pos[0] < N)
    if not ok.any(): return
    yi, xi = np.nonzero(ok); u, v = u[ok], v[ok]; i, j = u.astype(int), v.astype(int); f, g = (u - i)[:, None], (v - j)[:, None]; q = (a[j, i] * (1 - f) + a[j, i + 1] * f) * (1 - g) + (a[j + 1, i] * (1 - f) + a[j + 1, i + 1] * f) * g
    al = q[:, 3:4]; T = yi + y0, xi + x0; e = d[T]; rgb = q[:, :3] * ton; nx, ny = q[:, 4], -q[:, 5]; n2 = np.stack([nx * c - ny * s, nx * s + ny * c], -1)  # ny: aşağı doğru
    e[:, :3] = rgb * al + e[:, :3] * (1 - al); e[:, 4:] = n2 * al + e[:, 4:] * (1 - al); e[:, 3:4] = al + e[:, 3:4] * (1 - al); d[T] = e
def dal(d, p, q, w0, w1, renk):  # ince odun
    n = int(math.dist(p, q)) + 1
    for i in range(n):
        t = i / n; x, y = p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t; w = w0 + (w1 - w0) * t; X0, X1, Y0, Y1 = [int(max(0, min(N - 1, v))) for v in (x - w, x + w + 1, y - w, y + w + 1)]
        Y, X = np.mgrid[Y0:Y1 + 1, X0:X1 + 1]; m = (X - x) ** 2 + (Y - y) ** 2 <= w * w; e = d[Y0:Y1 + 1, X0:X1 + 1]; k = np.clip((X - x) / max(w, 1), -1, 1); e[m] = np.stack([renk[0] * (1 - .35 * k), renk[1] * (1 - .35 * k), renk[2] * (1 - .35 * k), k * 0 + 1, k * .7, k * 0], -1)[m]
def yaz(i, d):  # saydam yerlere komşu renk yayılır: uzaktan bakınca kenarda siyah halka olmaz
    a = d[..., 3:4]; c = d[..., :3]; on = a > .5; k, w = np.where(on, c / np.maximum(a, .01), 0), on.astype(np.float32); T, W = k.copy(), w.copy(); s = 1
    while s < 256:
        K, H = T, W
        for ax in (0, 1): K = K + np.roll(K, s, ax) + np.roll(K, -s, ax); H = H + np.roll(H, s, ax) + np.roll(H, -s, ax)
        T = np.where(W > 0, T, K / np.maximum(H, 1e-6)); W = np.maximum(W, (H > 0)); s *= 2
    im = np.dstack([np.where(on, k, T), a]); Image.fromarray(np.uint8(np.clip(im, 0, 1) * 255 + .5)).save(f'{O}/a{i}.webp', quality=88, method=6, exact=True)
    n = np.dstack([d[..., 4:6] * .5 + .5, np.ones((N, N, 1))]); Image.fromarray(np.uint8(np.clip(n, 0, 1) * 255 + .5)).resize((512, 512), Image.LANCZOS).save(f'{O}/b{i}.jpg', quality=88, subsampling=0); print(i, 'doluluk', round(float(on.mean()), 2))
# çınar: ana sürgün + yan sürgünler, karşılıklı yapraklar; arkadakiler koyu
P = parcala('leaves/londonPlane', [(i * 256, j * 304, i * 256 + 256, j * 304 + 304) for j in (0, 1) for i in range(4)])
for kart in (0, 1):
    d = bos(); od = (.30, .25, .17); L = []; ana = [(512, 1015), (500 + kart * 30, 700), (520 - kart * 40, 400)]; kol = [(ana[1], ana[2])] + [((512 + r.uniform(-14, 14), y), (512 + s * r.uniform(230, 330), y - r.uniform(170, 260))) for y, s in ((850, 1), (780, -1), (640, 1), (560, -1))]
    for a, b in zip(ana, ana[1:]): dal(d, a, b, 7, 4, od)
    for p, q in kol:
        dal(d, p, q, 4, 2, od); n = 8; yon = math.atan2(q[0] - p[0], p[1] - q[1])
        for i in range(n + 1): t = (i + .6) / (n + .6); L.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, yon + (0 if i == n else (1 if i % 2 else -1) * r.uniform(.65, 1.25)), r.random()))
    L += [(512, y, s * r.uniform(.9, 1.4), r.random()) for y, s in ((930, 1), (900, -1), (730, 1), (700, -1))]; L.sort(key=lambda q: q[3])
    for x, y, a, z in L: koy(d, P[r.integers(8)], (x, y), a, r.uniform(.66, .92), .62 + .5 * z, r.uniform(.62, 1))
    yaz(kart, d)
# fıstık çamı: dallanan sürgün, uçlarda iğne demetleri
Q = parcala('leaves/stonePineShoot', [(0, 0, 340, 544), (340, 0, 768, 544)]); d = bos(); L = []; od = (.42, .29, .18)
for i in range(64):
    a = r.uniform(-1.25, 1.25); m = 1 - abs(a) * .22; R = r.uniform(.2, 1) ** .7 * 560 * m; x, y = 512 + math.sin(a) * R, 930 - math.cos(a) * R; L.append((x, y, a * .75 + r.normal() * .22, r.random())); dal(d, (512 + math.sin(a) * R * .15, 960), (x, y), 5, 3, od)
dal(d, (512, 1020), (512, 900), 9, 7, od); L.sort(key=lambda q: q[3] - q[1] / 3000)
for x, y, a, z in L: koy(d, Q[r.integers(2)], (x, y), a, r.uniform(.34, .5), .55 + .55 * z, r.uniform(.75, 1.1))
yaz(2, d)
# selvi: üst üste binen pulsu sürgünler
K = parcala('leaves/cypress', [(0, 0, 285, 544), (285, 0, 768, 544)]); d = bos(); L = []; dal(d, (512, 1020), (512, 420), 7, 3, (.34, .24, .17))
for i in range(17): y = 1000 - i * 34; s = 1 if i % 2 else -1; L.append((512 + s * 8, y, s * r.uniform(.35, .75) * (1 - i / 34), r.random()))
L.append((512, 470, 0, 1)); L.sort(key=lambda q: q[3])
for x, y, a, z in L: koy(d, K[r.integers(2)], (x, y), a, r.uniform(.72, .92), .62 + .48 * z)
yaz(3, d)
# hurma dalı: tek yaprak kartı doldurur
c = ac('leaves/frond', 'albedo'); n = ac('leaves/frond', 'normal').convert('RGB').resize(c.size); al = np.asarray(c)[..., 3]; ys, xs = np.nonzero(al > 60); k = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1); print('hurma', k)
a = np.asarray(c.crop(k).resize((N - 16, N - 8), Image.LANCZOS)).astype(np.float32) / 255; m = np.asarray(n.crop(k).resize((N - 16, N - 8))).astype(np.float32) / 255 * 2 - 1; d = bos(); q = d[4:N - 4, 8:N - 8]; q[..., :3] = a[..., :3] * a[..., 3:]; q[..., 3] = a[..., 3]; q[..., 4] = m[..., 0]; q[..., 5] = -m[..., 1]; yaz(4, d)
for i, ad in enumerate(('plane', 'stonePine', 'cypress', 'palmLattice')):
    Image.open(f'{A}/bark/{ad}.albedo.avif').convert('RGB').resize((N, N)).save(f'{O}/a{5 + i}.webp', quality=84, method=6); m = np.asarray(Image.open(f'{A}/bark/{ad}.normal.avif').convert('RGB').resize((512, 512), Image.LANCZOS)).copy(); m[..., 1] = 255 - m[..., 1]; Image.fromarray(m).save(f'{O}/b{5 + i}.jpg', quality=88, subsampling=0)
print(sum(os.path.getsize(f'{O}/{f}') for f in os.listdir(O) if f[0] in 'ab') // 1024, 'KB')
