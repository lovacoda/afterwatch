# Afterwatch - Siber Guvenlik Denetim Raporu (v2)

**Tarih:** 2026-04-02
**Kapsam:** Tum backend API route'lari, auth sistemi, dosya yukleme, DB schemasi, client-side guvenlik, konfigürasyon
**Oncelik:** KRITIK > YUKSEK > ORTA > DUSUK

---

## ONCEKI DENETIMDE TAMAMLANAN DUZELTMELER

Asagidaki maddeler onceki denetimlerde tespit edilip giderilmistir:

| Madde | Durum |
|-------|-------|
| Path traversal fix (avatar upload) | Tamamlandi — `path.resolve` kontrolu eklendi |
| Avatar dosya tipi + boyut + magic bytes dogrulama | Tamamlandi — MIME allowlist, 5MB limit, magic bytes |
| SVG upload yasaklandi | Tamamlandi |
| TMDB proxy type/id dogrulama (SSRF) | Tamamlandi |
| JWT algorithm HS256 acikca belirtildi | Tamamlandi |
| Security headers (CSP, X-Frame-Options, X-Content-Type-Options vb.) | Tamamlandi |
| getUserFromRequest DB tutarliligi (likes, hidden, reports, comments) | Tamamlandi |
| Yorum uzunluk siniri (POST + PUT, max 5000) | Tamamlandi |
| Username karakter validasyonu (`[a-zA-Z0-9_]`) | Tamamlandi |
| Timing attack onlemi (forgot-password) | Tamamlandi — yapay gecikme eklendi |
| Reset token race condition (Prisma transaction) | Tamamlandi |
| req.json() try-catch (comments, likes, hidden, reports, reset-password) | Tamamlandi |
| Rate limiting (login, send-code, forgot-password, comments, likes, reports) | Tamamlandi |
| JWT invalidasyon (tokenVersion) | Tamamlandi — sifre degisince eski token'lar gecersiz |
| Merkezi middleware (token varlik kontrolu) | Tamamlandi |
| bcrypt duplikasyonu temizlendi (sadece bcryptjs) | Tamamlandi |
| Notification otomatik temizleme (30 gun) | Tamamlandi |
| poweredByHeader: false | Tamamlandi |

---

## BU DENETIMDE DUZELTILEN BULGULAR (2026-04-02)

| Madde | Durum |
|-------|-------|
| K1 — .env git gecmisi | Temiz — hic commit edilmemis |
| K3 — /api/me tokenVersion bypass | Duzeltildi — `getUserFromRequest` kullaniliyor |
| Y1 — Signup OTP brute-force | Duzeltildi — `signupLimiter` (10/15dk IP) eklendi |
| Y3 — Comment POST trim eksik | Duzeltildi — `text.trim()` + bos string kontrolu |
| O3 — OTP timing attack | Duzeltildi — `crypto.timingSafeEqual` + uzunluk kontrolu |
| O6 — Avatar eski dosya path kontrolu | Duzeltildi — POST + DELETE'te `path.resolve` kontrolu |
| O7 — mediaType validation | Duzeltildi — comments, my-list, favorites'ta whitelist |
| O8 — check-username rate limit | Duzeltildi — 30/dk IP limiti eklendi |
| Y4 — Comment→User onDelete eksik | Duzeltildi — `onDelete: Cascade` + migration |
| O4 — EmailVerification cleanup yok | Duzeltildi — send-code'da lazy cleanup (expired kayitlar silinir) |
| O5 — Leaderboard/top-commenters rate limit | Duzeltildi — 20/dk ve 30/dk IP limiti |
| D1 — bcrypt cost 10 → 12 | Duzeltildi — signup + reset-password |
| K2 — AUTH_SECRET zayif | Duzeltildi — 256-bit kriptografik random secret |
| O1 — CSP unsafe-eval | Kismen duzeltildi — `unsafe-eval` kaldirildi, `unsafe-inline` Tailwind icin kaliyor |

---

## ACIK KALAN BULGULAR

---

### YUKSEK

#### Y2. IP spoofing ile rate limit bypass
**Dosya:** `lib/rateLimit.ts:44-49`
**Sorun:** `getIp()` fonksiyonu `x-forwarded-for` header'ina guveniyor. Reverse proxy olmadan dogrudan internete aciksa, saldirgan bu header'i manipule ederek rate limit'i tamamen bypass edebilir.

**Aksiyon:** Production'da guvenilir reverse proxy arkasinda calistir.

---

### ORTA

#### O1. CSP'de `unsafe-inline`
**Dosya:** `next.config.ts:25`
**Sorun:** `unsafe-eval` kaldirildi. `unsafe-inline` styles icin Tailwind gerektirdigi icin kaliyor. Tam nonce-based CSP icin buyuk refactor gerekir.

**Durum:** Kismen duzeltildi — `unsafe-eval` kaldirildi.

---

#### O2. TMDB API key client-side'da acik
**Dosya:** `.env` — `NEXT_PUBLIC_TMDB_API_KEY`
**Sorun:** Client bundle'a dahil oluyor, herkes gorebilir.

**Aksiyon:** Ideal olarak server-side proxy uzerinden kullan.

---

### DUSUK

#### D2. JWT payload'da gereksiz bilgi
**Dosya:** `lib/auth.ts:11`
**Sorun:** JWT payload'inda `id`, `username`, `email` var. Sadece `id` ve `tokenVersion` yeterli.

---

#### D3. In-memory rate limiter
**Dosya:** `lib/rateLimit.ts`
**Sorun:** `RateLimiterMemory` — uygulama restart'inda sifirlanir, multi-instance'da calismaz. Production icin Redis gerekli.

---

#### D4. Cookie `sameSite: "lax"`
**Dosya:** `app/api/login/route.ts:58`
**Sorun:** `strict` daha guvenli olur ama mevcut yapi icin kabul edilebilir.

---

## OZET TABLOSU

| # | Seviye | Bulgu | Durum |
|---|--------|-------|-------|
| K1 | KRITIK | .env git gecmisi | Temiz — commit yok |
| K2 | KRITIK | AUTH_SECRET zayif | DUZELTILDI — 256-bit random secret |
| K3 | KRITIK | /api/me tokenVersion bypass | DUZELTILDI |
| Y1 | YUKSEK | Signup OTP brute-force | DUZELTILDI |
| Y2 | YUKSEK | IP spoofing → rate limit bypass | ACIK — deployment seviyesinde |
| Y3 | YUKSEK | Comment POST trim eksik | DUZELTILDI |
| Y4 | YUKSEK | Comment→User onDelete eksik | DUZELTILDI |
| O1 | ORTA | CSP unsafe-inline/eval | KISMEN — unsafe-eval kaldirildi |
| O2 | ORTA | TMDB key client-side | ACIK |
| O3 | ORTA | OTP timing attack | DUZELTILDI |
| O4 | ORTA | EmailVerification cleanup yok | DUZELTILDI |
| O5 | ORTA | Leaderboard rate limit/cache yok | DUZELTILDI |
| O6 | ORTA | Avatar eski dosya path kontrolu | DUZELTILDI |
| O7 | ORTA | mediaType validation yok | DUZELTILDI |
| O8 | ORTA | check-username rate limit yok | DUZELTILDI |
| D1 | DUSUK | bcrypt cost 10 → 12 | DUZELTILDI |
| D2 | DUSUK | JWT payload fazla bilgi | DUZELTILDI — sadece id + tokenVersion |
| D3 | DUSUK | In-memory rate limiter | ACIK |
| D4 | DUSUK | Cookie sameSite lax | DUZELTILDI — strict |

**Toplam:** 19 bulgu — 15 duzeltildi (1 kismen), 4 acik (0 kritik, 1 yuksek, 2 orta, 2 dusuk)

---

## PRODUCTION'A GECINCE YAPILACAKLAR

| # | Ne yapilacak | Neden |
|---|-------------|-------|
| 1 | Reverse proxy kur (nginx/Caddy) ve `proxy_set_header X-Forwarded-For $remote_addr` ekle | IP spoofing ile rate limit bypass engellenir (Y2) |
| 2 | Rate limiter'i Redis'e tasI — `RateLimiterMemory` → `RateLimiterRedis` | Sunucu restart'ta sayaclar sifirlanmaz, multi-instance calisir (D3) |
| 3 | Deploy platformunu sec: Vercel ise Y2 otomatik cozulur, VPS ise nginx gerekir | — |
| 4 | HTTPS zorunlu oldugundan emin ol — cookie `secure: true` zaten production'da aktif | — |
| 5 | AUTH_SECRET'i production ortam degiskeni olarak ayarla (kod icinde tutma) | — |
