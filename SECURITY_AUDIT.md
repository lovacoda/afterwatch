# Afterwatch - Siber Guvenlik Denetim Raporu

**Tarih:** 2026-03-30

---

## TAMAMLANAN DUZELTMELER

| Madde | Durum | Commit |
|-------|-------|--------|
| #1 Path traversal fix (avatar upload) | ✅ Tamamlandi | `8a03649` |
| #2 Avatar dosya tipi + boyut + magic bytes dogrulama | ✅ Tamamlandi | `8a03649` |
| #4 TMDB proxy type/id dogrulama (SSRF) | ✅ Tamamlandi | `8a03649` |
| #6 JWT algorithm HS256 acikca belirtildi | ✅ Tamamlandi | `8a03649` |
| #5/#17 Security headers + next.config (poweredBy, images) | ✅ Tamamlandi | pending commit |
| #7 getUserFromRequest DB tutarliligi (likes, hidden, reports, comments) | ✅ Tamamlandi | pending commit |
| #8 Yorum uzunluk siniri (POST + PUT, max 5000) | ✅ Tamamlandi | pending commit |
| #10 Username karakter validasyonu (`[a-zA-Z0-9_]`) | ✅ Tamamlandi | pending commit |
| #12 Timing attack onlemi (forgot-password) | ✅ Tamamlandi | pending commit |
| #13 Reset token race condition (Prisma transaction) | ✅ Tamamlandi | pending commit |
| #18 req.json() try-catch (comments, likes, hidden, reports, reset-password) | ✅ Tamamlandi | `1364805` |
| #3 Rate limiting (login, signup/send-code, forgot-password, comments, likes, reports) | ✅ Tamamlandi | `0a32c48` |
| #9 JWT invalidasyon (tokenVersion — sifre degisince eski token'lar gecersiz) | ✅ Tamamlandi | `bf71feb` |
| #14 Merkezi middleware (token varlik kontrolu, PROTECTED_PREFIXES) | ✅ Tamamlandi | pending commit |
| #15 bcrypt duplikasyonu temizlendi (npm uninstall bcrypt) | ✅ Tamamlandi | pending commit |
| #16 Notification otomatik temizleme (30 gun, GET cagrısında) | ✅ Tamamlandi | pending commit |

**Detaylar:**
- `app/api/profile/avatar/route.ts`: MIME allowlist, 5MB limit, magic bytes kontrolu, path traversal korumasi eklendi. SVG yasaklandi.
- `app/api/title/[type]/[id]/route.ts`: `type` icin `["movie","tv"]` whitelist, `id` icin `^\d+$` regex dogrulamasi.
- `lib/auth.ts`: `jwt.sign` icin `algorithm: "HS256"`, `jwt.verify` icin `algorithms: ["HS256"]` eklendi.
- `next.config.ts`: `poweredByHeader: false`, image domain kısıtlaması, security headers (CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy).
- `app/api/comments/route.ts`: Local JWT-only getUserFromRequest → lib/auth DB-backed versiyona gecildi. POST + PUT'a max 5000 karakter siniri eklendi. req.json() try-catch eklendi.
- `app/api/likes/route.ts`, `app/api/hidden/route.ts`, `app/api/reports/route.ts`: verifyAuthToken → getUserFromRequest (DB lookup). req.json() try-catch eklendi.
- `app/api/signup/send-code/route.ts`: Username'e `^[a-zA-Z0-9_]+$` karakter validasyonu eklendi.
- `app/api/forgot-password/route.ts`: Kullanici bulunamazsa 400-800ms yapay gecikme (timing attack onlemi).
- `app/api/reset-password/route.ts`: Token kontrol + sifre guncelle + token sil islemi atomik `prisma.$transaction` icine alindi (race condition fix). req.json() try-catch eklendi.
- `lib/rateLimit.ts`: RateLimiterMemory tabanli merkezi rate limiter fabrikasi olusturuldu. login (10/15dk IP), send-code (5/saat IP), forgot-password (3/saat IP), comments (20/dk user), likes (60/dk user), reports (10/saat user).

---

**Kapsam:** Tum backend API route'lari, authentication sistemi, dosya yukleme, veritabani schemasi, client-side guvenlik, konfigürasyon
**Oncelik Siralamasi:** KRITIK > YUKSEK > ORTA > DUSUK > BILGILENDIRME

---

## KRITIK SEVIYE

### 1. Avatar Upload - Path Traversal Zafiyeti
**Dosya:** `app/api/profile/avatar/route.ts:35-43`
**Sorun:** Dosya uzantisi, kullanicinin gonderdigi MIME type'dan (`file.type`) turetiliyor. `safeExt` regex'i (`/[+;,\s]/`) sadece `+`, `;`, `,` ve whitespace karakterlerini filtreliyor — `/` ve `..` filtrelenmiyor.

```ts
const fileExtFromType = file.type.split("/")[1];       // "../../etc/passwd" olabilir
const safeExt = fileExtFromType.split(/[+;,\s]/)[0];  // "../../etc/passwd" aynen kalir
const fileName = `user_${user.id}_${timestamp}.${safeExt}`;
const filePath = path.join(uploadDir, fileName);       // path.join ".." resolve eder!
```

**Saldiri Senaryosu:** Bir saldirgan `Content-Type: image/../../malicious` gibi bir MIME type gonderirse, `path.join` dosya yolundaki `..` komponentlerini cozumler ve dosya `public/avatars/` disina yazilabilir. Bu, sunucu uzerinde rastgele dosya yazma (arbitrary file write) guvenligi acigidir.

**Cozum:**
```ts
// Sadece bilinen uzantilara izin ver
const ALLOWED_EXTENSIONS = ["jpg", "jpeg", "png", "gif", "webp"];
const ext = file.type.split("/").pop()?.toLowerCase().replace(/[^a-z]/g, "") || "jpg";
if (!ALLOWED_EXTENSIONS.includes(ext)) {
  return NextResponse.json({ ok: false, error: "Unsupported file type" }, { status: 400 });
}
// Ek olarak path traversal kontrolu:
const finalPath = path.resolve(uploadDir, fileName);
if (!finalPath.startsWith(path.resolve(uploadDir))) {
  return NextResponse.json({ ok: false, error: "Invalid file path" }, { status: 400 });
}
```

---

### 2. Avatar Upload - Dosya Icerik Dogrulamasi Yok
**Dosya:** `app/api/profile/avatar/route.ts:29-49`
**Sorun:** Yuklenen dosyanin gercekten bir gorsel olup olmadigi dogrulanmiyor. Magic bytes (dosya baslik bayti) kontrolu yok. Dosya boyutu siniri yok.

**Saldiri Senaryolari:**
- **SVG ile XSS:** `image/svg+xml` MIME type ile `<script>alert('XSS')</script>` iceren bir SVG yuklenebilir. SVG dosyalari tarayicida acildiginda JavaScript calistirir.
- **Buyuk dosya ile DoS:** Dosya boyutu siniri olmadigindan, cok buyuk dosyalar yuklenerek disk ve bellek tuketilebilir.
- **Polyglot dosyalar:** Gorsel gibi gorunen ama aslinda HTML/JS iceren dosyalar yuklenebilir.

**Cozum:**
```ts
// 1. Dosya boyutu siniri (ornek: 5MB)
const MAX_SIZE = 5 * 1024 * 1024;
if (buffer.length > MAX_SIZE) {
  return NextResponse.json({ ok: false, error: "File too large (max 5MB)" }, { status: 400 });
}

// 2. Magic bytes kontrolu
const MAGIC_BYTES = {
  jpg: [0xFF, 0xD8, 0xFF],
  png: [0x89, 0x50, 0x4E, 0x47],
  gif: [0x47, 0x49, 0x46],
  webp: [0x52, 0x49, 0x46, 0x46], // RIFF header
};

// 3. SVG'yi tamamen yasakla
if (file.type.includes("svg")) {
  return NextResponse.json({ ok: false, error: "SVG not allowed" }, { status: 400 });
}
```

---

### 3. Rate Limiting Yok - Brute Force ve Spam
**Etkilenen Dosyalar:**
- `app/api/login/route.ts` — Sifre brute force
- `app/api/signup/route.ts` — Toplu sahte hesap olusturma
- `app/api/forgot-password/route.ts` — Email bombalama
- `app/api/comments/route.ts` POST — Yorum spam
- `app/api/likes/route.ts` — Like/unlike spam
- `app/api/reports/route.ts` — Report spam

**Sorun:** Hicbir API endpoint'inde rate limiting (hiz sinirlamasi) uygulanmamis. Bu, asagidaki saldirilara kapi aciyor:

1. **Login brute force:** Saldirgan saniyede binlerce sifre deneyebilir
2. **Credential stuffing:** Sizdirilmis sifre listeleriyle toplu deneme
3. **Account enumeration:** Login'de email/username ayrimini deneye deneye var olan hesaplari tespit etme (mevcut hata mesaji "Invalid credentials" ile kismi koruma var, ama timing attack hala mumkun)
4. **Forgot password abuse:** Bir email adresine surekli reset linkleri gondererek email bombalama
5. **Comment/like spam:** Botlarla platform spam

**Cozum:** Next.js middleware veya bir rate limiting kutuphanesi kullanilmali:
```ts
// Ornek: upstash/ratelimit veya rate-limiter-flexible
// Login icin: IP basina 5 deneme / 15 dakika
// Signup icin: IP basina 3 hesap / saat
// Forgot password: Email basina 3 istek / saat
// Comments: Kullanici basina 10 yorum / dakika
```

---

### 4. SSRF - TMDB Proxy'de `type` Parametresi Dogrulanmiyor
**Dosya:** `app/api/title/[type]/[id]/route.ts:8-15`
**Sorun:** `type` parametresi sadece `"movie"` veya `"tv"` olarak dogrulanmiyor. Saldirgan, TMDB API'nin farkli endpoint'lerine erisebilir veya URL manipulasyonu yapabilir.

```ts
const res = await fetch(
  `https://api.themoviedb.org/3/${type}/${id}?api_key=${process.env.NEXT_PUBLIC_TMDB_API_KEY}`
);
```

**Saldiri Senaryosu:** `type=movie/1?api_key=x&` gibi bir deger gonderilerek URL yapisi bozulabilir, baska TMDB endpoint'leri cagirilabilir veya API key farkli kontekslerde kullanilabilir.

**Cozum:**
```ts
const ALLOWED_TYPES = ["movie", "tv"];
if (!ALLOWED_TYPES.includes(type)) {
  return NextResponse.json({ ok: false, error: "Invalid type" }, { status: 400 });
}
```

---

## YUKSEK SEVIYE

### 5. JWT Token - Sifre Degisikliginde Invalidasyon Yok
**Dosya:** `app/api/reset-password/route.ts`, `lib/auth.ts`
**Sorun:** Kullanici sifresini degistirdikten sonra mevcut JWT token'lari gecerli kalmaya devam ediyor (7 gun boyunca). Bir hesap ele gecirilmis ve sifre degistirilmis olsa bile, saldirganin eski token'i hala calisir.

**Cozum Onerileri:**
1. User modeline `tokenVersion` veya `passwordChangedAt` field'i ekle
2. JWT'ye bu versiyonu dahil et
3. Token dogrulama sirasinda versiyonu kontrol et
4. Sifre degisikligi, logout veya hesap guvenligi islemi yapildiginda versiyonu artir

```prisma
model User {
  // ...mevcut alanlar
  tokenVersion Int @default(0)
}
```

---

### 6. JWT Algorithm Belirtilmemiyor
**Dosya:** `lib/auth.ts:12`
**Sorun:** `jwt.sign()` cagirisinda acikca algorithm belirtilmemis. `jsonwebtoken` kutuphanesi varsayilan olarak HS256 kullaniyor, ancak bu "Algorithm Confusion Attack" riskine kapi aciyor.

**Saldiri Senaryosu:** Bazi JWT kutuphanelerinde `alg: "none"` kabul eden zafiyetler bulunmustu. Algorithm'i acikca belirtmek best practice'tir.

**Cozum:**
```ts
export function signAuthToken(payload) {
  return jwt.sign(payload, AUTH_SECRET, { expiresIn: "7d", algorithm: "HS256" });
}

export function verifyAuthToken(token) {
  return jwt.verify(token, AUTH_SECRET, { algorithms: ["HS256"] });
}
```

---

### 7. Security Headers Eksik
**Dosya:** `next.config.ts`
**Sorun:** Hicbir guvenlik basligi yapilandirilmamis. Su basliklar eksik:

| Baslik | Amac |
|---|---|
| `Content-Security-Policy` | XSS ve veri enjeksiyonunu onler |
| `X-Content-Type-Options: nosniff` | MIME type sniffing'i engeller (ozellikle avatar upload icin kritik) |
| `X-Frame-Options: DENY` | Clickjacking saldirisini onler |
| `Strict-Transport-Security` | HTTPS zorunlulugunu saglar |
| `X-XSS-Protection: 0` | Tarayici XSS filtresi (eski ama hala onerilen) |
| `Referrer-Policy: strict-origin-when-cross-origin` | Referer bilgisi sizintisini sinirlar |
| `Permissions-Policy` | Kamera, mikrofon, geolocation erisimini sinirlar |

**Cozum (next.config.ts):**
```ts
const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-XSS-Protection", value: "0" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; img-src 'self' https://image.tmdb.org data:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://api.themoviedb.org;"
          },
        ],
      },
    ];
  },
};
```

---

### 8. `getUserFromRequest` Tutarsizligi - Silinmis Kullanici Riski
**Etkilenen Dosyalar:**
- `app/api/comments/route.ts:6-12` — Sadece JWT payload kullanir, DB kontrolu yok
- `app/api/likes/route.ts:5-9` — Ayni sorun
- `app/api/hidden/route.ts:5-8` — Ayni sorun
- `app/api/reports/route.ts:6-7` — Ayni sorun

**Sorun:** Bazi route'lar JWT payload'dan dogrudan `me.id` kullanarak islem yapiyor, veritabanindan kullanicinin hala var olup olmadigini kontrol etmiyor. Eger bir kullanici silinirse (veya ban edilirse), 7 gun boyunca gecerli JWT ile islem yapabilir.

**Cozum:** Tum route'larda tutarli olarak DB lookup yapan `getUserFromRequest` fonksiyonunu kullan:
```ts
// DOGRU: lib/auth.ts'deki versiyonu kullan (DB'den kontrol eder)
import { getUserFromRequest } from "@/lib/auth";

// YANLIS: Sadece JWT payload'a guvenme
function getUserFromRequest(req) {
  const token = req.cookies.get("afterwatch_token")?.value;
  return token ? verifyAuthToken(token) : null; // DB kontrolu YOK
}
```

---

### 9. Yorum Metin Uzunlugu Siniri Yok
**Dosya:** `app/api/comments/route.ts:80-138`
**Sorun:** Yorum metni (`text`) icin maksimum uzunluk siniri yok. Saldirgan cok buyuk yorumlar gondererek:
1. Veritabanini sisirebilir (DB DoS)
2. Render performansini dusurur (Client DoS)
3. Diger kullanicilarin deneyimini bozar

**Cozum:**
```ts
const MAX_COMMENT_LENGTH = 5000; // veya uygun bir sinir
if (text.trim().length > MAX_COMMENT_LENGTH) {
  return NextResponse.json(
    { ok: false, error: `Comment too long (max ${MAX_COMMENT_LENGTH} chars)` },
    { status: 400 }
  );
}
```

---

## ORTA SEVIYE

### 10. CSRF Korumasi Yetersiz
**Sorun:** Cookie'lerde `sameSite: "lax"` kullaniliyor ki bu POST istekleri icin kismi koruma saglar. Ancak:
- `lax` modu, top-level navigation'da (ornegin bir form submit) cookie'yi gonderir
- State-changing GET isteklerinde (varsa) hicbir koruma yok
- Ozel bir CSRF token mekanizmasi yok

**Mevcut Durum:** Tum state-changing islemler POST/PUT/DELETE kullandigi icin `sameSite: lax` buyuk oranda yeterli. Ancak ekstra guvenlik icin:

**Cozum:**
- Custom header kontrolu ekle (ornegin `X-Requested-With: XMLHttpRequest`)
- Veya `sameSite: "strict"` kullan (UX etkisi olabilir)
- Veya Double Submit Cookie pattern'i uygula

---

### 11. Sifre Politikasi Cok Zayif
**Dosya:** `app/api/signup/route.ts:26-28`, `app/api/reset-password/route.ts:12-13`
**Sorun:** Sifre gereksinimleri sadece minimum 6 karakter. Su kontrollerden hicbiri yok:
- Buyuk harf zorunlulugu
- Rakam zorunlulugu
- Ozel karakter zorunlulugu
- Yaygin sifre (password, 123456, vb.) kontrolu
- Sifre gecmisi kontrolu (ayni sifreyi tekrar kullanma)

**Cozum:**
```ts
function validatePassword(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters";
  if (!/[A-Z]/.test(password)) return "Password must contain an uppercase letter";
  if (!/[a-z]/.test(password)) return "Password must contain a lowercase letter";
  if (!/[0-9]/.test(password)) return "Password must contain a number";
  // Opsiyonel: yaygin sifre kontrolu
  const common = ["password", "123456", "12345678", "qwerty"];
  if (common.includes(password.toLowerCase())) return "Password too common";
  return null;
}
```

---

### 12. Autoincrement ID'ler - Kaynak Numaralandirma (Enumeration)
**Dosya:** `prisma/schema.prisma` — Tum modeller
**Sorun:** Tum modellerde `@id @default(autoincrement())` kullaniliyor. Bu, saldirganin:
1. Toplam kullanici/yorum sayisini tahmin etmesini saglar
2. Diger kullanicilarin ID'lerini kolayca numaralandirir
3. IDOR (Insecure Direct Object Reference) saldirilari icin temel olusturur

**Cozum:** Dis dunyaya acik ID'ler icin UUID veya CUID kullanilmali:
```prisma
model User {
  id        String @id @default(cuid())
  // veya
  id        String @id @default(uuid())
}
```
> **Not:** Bu degisiklik buyuk refactoring gerektirir. Kisa vadede, API response'larda gereksiz yere ID'lerin expose edilmemesi saglannabilir.

---

### 13. Error Handling - Bilgi Sizintisi
**Etkilenen Dosyalar:**
- `app/api/my-list/route.ts:24` — `console.error("MY-LIST GET ERROR", e)` tam hata detayini loglar
- `app/api/forgot-password/route.ts:58` — `console.error("Failed to send reset email:", err)`

**Sorun:** Hata detaylari production'da console'a yaziliyor. Stack trace'ler hassas bilgiler icerebilir (dosya yollari, veritabani baglanti bilgileri, vb.).

**Cozum:**
1. Production'da yapilandirilmis bir loglama kutuphanesi kullan (pino, winston)
2. Hassas bilgileri filtrele
3. Kullaniciya sadece genel hata mesajlari goster (zaten buyuk olcude yapiliyor, iyi)

---

### 14. Username Validation - Ozel Karakter Kontrolu Yok
**Dosya:** `app/api/signup/route.ts:18-19`
**Sorun:** Username sadece uzunluk kontrolune tabi (3-30 karakter). Ozel karakterler, bosluklar, HTML/script etiketleri, unicode karakterleri serbest. Bu:
1. Sahte profiller icin confusable unicode karakterleri kullanilabilir (homograph attack)
2. Display context'lerde beklenmedik render sorunlarina yol acabilir
3. URL encoding sorunlarina neden olabilir

**Cozum:**
```ts
// Sadece alfanumerik, alt cizgi ve tire izin ver
if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
  return NextResponse.json(
    { ok: false, error: "Username can only contain letters, numbers, underscores, and hyphens" },
    { status: 400 }
  );
}
```

---

### 15. `bcrypt` ve `bcryptjs` Duplikasyonu
**Dosya:** `package.json:12-13`
**Sorun:** Hem `bcrypt` hem `bcryptjs` dependency olarak yuklu. Bu:
1. Farkli modullerde farkli implementasyonlar kullanilabilir (tutarsizlik)
2. `bcrypt` native bindings gerektiriyor — build sorunlarina yol acabilir
3. Gereksiz dependency artisi

**Mevcut Kullanim:** Tum route'lar `bcryptjs` kullaniyor. `bcrypt` paketin kaldirmak guvenlidir.

**Cozum:** `npm uninstall bcrypt` ile native paketi kaldir, sadece `bcryptjs` kullan.

---

### 16. Forgot Password - Timing Attack ile User Enumeration
**Dosya:** `app/api/forgot-password/route.ts:22-27`
**Sorun:** Kullanici bulunamazsa hemen `{ ok: true }` donuyor, bulunursa token olusturma + email gonderme islemi yapiyor. Iki senaryo arasindaki zaman farki, saldirganin bir email'in kayitli olup olmadigini anlamasina olanak tanir.

```ts
// Hizli donus - kullanici yok
if (!user) {
  return NextResponse.json({ ok: true });
}

// Yavas donus - token olustur + email gonder (yuzlerce ms)
await prisma.passwordResetToken.create(...);
await transporter.sendMail(...);
```

**Cozum:** Her iki durumda da benzer sureler gecmesini sagla:
```ts
if (!user) {
  // Sahte gecikme ekle (email gonderme suresi kadar)
  await new Promise(r => setTimeout(r, 500 + Math.random() * 500));
  return NextResponse.json({ ok: true });
}
```

---

### 17. Password Reset Token - Tek Kullanimlik Degil (Race Condition)
**Dosya:** `app/api/reset-password/route.ts:16-29`
**Sorun:** Token kontrolu ve silme islemi atomik degil. Bir saldirgan ayni token ile cok hizli birden fazla istek gonderirse (race condition), token silinmeden once birden fazla sifre degisikligi islemi baslatabilir.

**Cozum:** Prisma transaction kullan:
```ts
await prisma.$transaction(async (tx) => {
  const resetToken = await tx.passwordResetToken.findUnique({ where: { token } });
  if (!resetToken || resetToken.expiresAt < new Date()) throw new Error("Invalid token");

  await tx.user.update({ where: { id: resetToken.userId }, data: { password: hashed } });
  await tx.passwordResetToken.delete({ where: { token } });
});
```

---

## DUSUK SEVIYE

### 18. `next.config.ts` - Bos Konfigürasyon
**Dosya:** `next.config.ts`
**Sorun:** Hicbir guvenlik konfigürasyonu yok:
- `poweredBy` header'i gizlenmemis (Next.js versiyonunu aciga cikarir)
- Image domain kisitlamasi yok
- Redirect/rewrite kurallari yok

**Cozum:**
```ts
const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "image.tmdb.org" },
    ],
  },
};
```

---

### 19. Middleware Katmani Yok
**Sorun:** `middleware.ts` dosyasi mevcut degil. Tum auth kontrolleri her route icinde tekrar tekrar yapiliyor. Bu:
1. Bir route'da auth kontrolunun unutulma riskini arttirir
2. Merkezi rate limiting, logging veya guvenlik kontrollerini imkansiz kilar
3. Kod tekrarini arttirir

**Cozum:** Merkezi bir middleware olustur:
```ts
// middleware.ts
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PROTECTED_ROUTES = ["/api/comments", "/api/likes", "/api/my-list", "/api/profile"];

export function middleware(request: NextRequest) {
  const token = request.cookies.get("afterwatch_token")?.value;

  if (PROTECTED_ROUTES.some(r => request.nextUrl.pathname.startsWith(r))) {
    if (!token) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
  }

  return NextResponse.next();
}
```

---

### 20. Notification Temizleme Mekanizmasi Yok
**Dosya:** `app/api/notifications/route.ts`
**Sorun:** Bildirimler surekli birikir, silme mekanizmasi yok. Uzun vadede veritabani sismesine neden olur.

**Cozum:** Periyodik temizlik veya eski bildirimleri otomatik silen bir cron job/DB trigger ekle:
```ts
// 30 gunluk bildirim limiti
await prisma.notification.deleteMany({
  where: { createdAt: { lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }
});
```

---

### 21. TMDB API Key Client-Side Exposure
**Sorun:** `NEXT_PUBLIC_TMDB_API_KEY` client-side'da aciga cikiyor. TMDB key'leri genelde halka acik kabul edilir, ancak:
1. Key kotu amacli kullanim icin istismar edilebilir (TMDB rate limit'lerinizi tuketme)
2. TMDB API kullanim kosullarini ihlal edebilir

**Cozum:** Tum TMDB cagrilarini backend proxy uzerinden yonlendir (performans vs guvenlik dengesi).

---

### 22. Avatarlarda Cache-Control Eksik
**Dosya:** `app/api/profile/avatar/route.ts`
**Sorun:** Yuklenen avatarlar `public/avatars/` dizinine kaydediliyor ancak cache-control header'lari ayarlanmamis. Eski avatarlar CDN/tarayici cache'inde kalabilir.

---

### 23. Comment Silme - Cascade Eksikligi
**Dosya:** `prisma/schema.prisma:45-60`
**Sorun:** `Comment` modeli `onDelete: Cascade` tanimlamiyor. `User` silindiginde yorumlar yetim kalir. Ayrica, bir parent comment silindiginde reply'lar `parentId` referanslari bozulur (orphaned replies).

---

## BILGILENDIRME

### 24. Cookie `secure` Flag'i Sadece Production'da Aktif
**Dosya:** `app/api/login/route.ts:48`
**Mevcut:** `secure: process.env.NODE_ENV === "production"`
**Not:** Development'ta HTTP uzerinden calismak icin dogru bir yaklasim. Ancak production deploy'unda HTTPS zorunlulugu saglanmalidir.

---

### 25. `req.json()` icin try-catch Yok
**Etkilenen Dosyalar:** Cogu API route
**Sorun:** `await req.json()` cagrilari try-catch ile sarilmamis. Malformed JSON body gonderilirse unhandled exception olusabilir.

**Cozum:**
```ts
let body;
try {
  body = await req.json();
} catch {
  return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
}
```

---

### 26. Duplicate bcrypt Import Tipleri
**Dosya:** `package.json`
**Sorun:** `@types/bcrypt` veya `@types/bcryptjs` dev dependency olarak gorulmuyor. TypeScript type safety eksik olabilir.

---

## ONCELIK SIRALI EYLEM PLANI

| Oncelik | Madde | Tahmini Etki | Zorluk |
|---------|-------|-------------|--------|
| 1 | Path traversal fix (avatar upload) | KRITIK | Kolay |
| 2 | Avatar dosya tipi + boyut dogrulama | KRITIK | Kolay |
| 3 | Rate limiting ekleme | KRITIK | Orta |
| 4 | TMDB proxy type dogrulama | KRITIK | Kolay |
| 5 | Security headers ekleme | YUKSEK | Kolay |
| 6 | JWT algorithm belirtme | YUKSEK | Kolay |
| 7 | getUserFromRequest tutarliligi | YUKSEK | Kolay |
| 8 | Yorum uzunluk siniri | YUKSEK | Kolay |
| 9 | JWT invalidasyon mekanizmasi | YUKSEK | Orta |
| 10 | Username validation guclendir | ORTA | Kolay |
| 11 | Sifre politikasi guclendir | ORTA | Kolay |
| 12 | Timing attack onlemi (forgot-password) | ORTA | Kolay |
| 13 | Reset token race condition fix | ORTA | Kolay |
| 14 | Middleware katmani | DUSUK | Orta |
| 15 | bcrypt duplikasyonunu temizle | DUSUK | Kolay |
| 16 | Notification temizleme | DUSUK | Kolay |
| 17 | next.config guvenlik ayarlari | DUSUK | Kolay |
| 18 | req.json() try-catch | BILGILENDIRME | Kolay |

---

## OZET

**Toplam Bulgu:** 26
**Kritik:** 4 | **Yuksek:** 5 | **Orta:** 8 | **Dusuk:** 6 | **Bilgilendirme:** 3

En acil mudahale gerektiren konular:
1. **Avatar upload'daki path traversal** — sunucu uzerinde rastgele dosya yazma imkani verir
2. **Avatar icerik dogrulama** — SVG XSS ve buyuk dosya DoS riski
3. **Rate limiting eksikligi** — brute force, spam ve DoS'a tamamen acik
4. **TMDB proxy input validation** — SSRF potansiyeli

Bu bulgularin onemli kismi kucuk kod degisiklikleriyle hizla giderilebilir. Oncelik tablosundaki siralamaya gore ilerlemek onerilir.
