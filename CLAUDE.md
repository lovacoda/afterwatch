# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Start dev server at http://localhost:3000
npm run build      # Production build
npm run lint       # Run ESLint
npx prisma migrate dev   # Apply schema changes to DB
npx prisma studio        # Open Prisma GUI
npx prisma generate      # Regenerate Prisma client after schema changes
```

## Environment Variables

Required in `.env`:
- `DATABASE_URL` – PostgreSQL connection string
- `AUTH_SECRET` – JWT signing secret (app throws on startup if missing)
- `NEXT_PUBLIC_TMDB_API_KEY` – TMDB API key (used client-side directly)
- `GMAIL_USER` / `GMAIL_APP_PASSWORD` – nodemailer for verification + reset emails
- `SUPABASE_URL` / `SUPABASE_SERVICE_KEY` / `SUPABASE_BUCKET` – avatar storage (bucket adı: `Avatars`)
- `NEXT_PUBLIC_BASE_URL` – forgot password email linklerinde kullanılır (production: `https://www.afterwatch.net`)

## Architecture

**Afterwatch** is a social platform where users comment on movies and TV shows. Built with Next.js 16 App Router, React 19, Prisma (PostgreSQL), Tailwind CSS v4, JWT auth, and TMDB API.

### Auth Flow
- JWT stored in `afterwatch_token` HttpOnly cookie (7d expiry)
- `lib/auth.ts` exports `signAuthToken`, `verifyAuthToken`, `getUserFromRequest`
- Client-side auth state: `app/AuthContext.tsx` → `useAuth()` hook provides `{ user, loading, refresh, setUser }`
- Login modal triggered via `window.dispatchEvent(new Event("afterwatch_open_login"))` from anywhere in the app

### Page Structure
- `app/layout.tsx` – wraps everything with `<AuthProvider>` + `<TopNav>`
- `app/TopNav.tsx` – sticky nav with inline login/signup modals, TMDB search dropdown, avatar crop rendering
- `app/title/[type]/[id]/page.tsx` – main detail page; `type` is `"movie"` or `"tv"`, `id` is TMDB ID. Handles comments, replies, season/episode selector for TV
- `app/discover/page.tsx` – grid of popular/top content fetched from TMDB
- `app/profile/page.tsx` – avatar upload + crop (crop persisted to localStorage)
- `app/my-list/page.tsx` – user's watchlist

### API Routes (`app/api/`)
All routes return `{ ok: boolean, ...data }` or `{ ok: false, error: string }`.

| Route | Methods | Notes |
|---|---|---|
| `/api/comments` | GET, POST, PUT, DELETE | PUT: edit (auth + ownership); DELETE: auth + ownership |
| `/api/login` | POST | Returns JWT cookie + avatarUrl |
| `/api/logout` | POST | Clears cookie |
| `/api/me` | GET | Returns current user — likeCount from DB (not hardcoded) |
| `/api/signup` | POST | Verifies 6-digit code + creates user |
| `/api/signup/send-code` | POST | Validates fields + MX record check + sends 6-digit verification code (15 min expiry) |
| `/api/my-list` | GET, POST | Watchlist CRUD |
| `/api/profile/avatar` | POST, DELETE | POST: upload avatar; DELETE: remove avatar (clears DB + file) |
| `/api/title/[type]/[id]` | GET | TMDB proxy |
| `/api/user/[username]` | GET | Public profile: username, avatarUrl, createdAt, commentCount, likeCount |
| `/api/user/[username]/favorites` | GET | Public favorite titles list |
| `/api/profile/favorites` | GET, POST, DELETE | Own favorites — max 8; stores tmdbId, mediaType, title, posterPath |
| `/api/reports` | POST | Save comment report (reason: Inappropriate / Spoiler); unique per user+comment |
| `/api/hidden` | POST | Toggle comment hidden state for current user |
| `/api/notifications` | GET, PATCH | GET: unread notifications + auto-delete >30 days old; PATCH: mark all read |
| `/api/likes` | POST | Toggle like on a comment |
| `/api/top-commenters` | GET | Top 5 commenters by comment count |
| `/api/leaderboard` | GET | All commenters paginated — page 1: 100, page 2+: 500 each; skip/take calculated accordingly |

**Next.js 16 note:** Dynamic route params are Promises — always `await params` in route handlers.

### Middleware (`middleware.ts`)
- Token varlık kontrolü tüm korumalı API route'larında merkezi olarak yapılır
- `PROTECTED_PREFIXES`: `/api/comments`, `/api/likes`, `/api/hidden`, `/api/reports`, `/api/my-list`, `/api/profile`, `/api/notifications`
- Cookie yoksa 401 döner; tam DB validasyonu yine de her route içinde `getUserFromRequest` ile yapılır

### Username Case Sensitivity
- Kullanıcı adları **case-preserved** olarak saklanır (örn. "Mert" → "Mert")
- Uniqueness check **case-insensitive**: `mode: "insensitive"` — `check-username`, `send-code`, `signup` route'larında
- Login da case-insensitive username lookup yapar: `{ username: { equals: email, mode: "insensitive" } }`
- Email her zaman lowercase saklanır

### JWT & Auth Güvenlik Notları
- `tokenVersion` field'ı User modelinde — şifre sıfırlanınca +1 artır, eski tüm token'lar geçersiz olur
- `signAuthToken` çağrısında `tokenVersion` payload'a dahil edilmeli
- `getUserFromRequest` DB'deki tokenVersion ile payload'daki tokenVersion'ı karşılaştırır
- `bcrypt` paketi kaldırıldı, sadece `bcryptjs` kullanılıyor

### TMDB Integration
TMDB is called directly from the client (not proxied) using `NEXT_PUBLIC_TMDB_API_KEY`. Image base URL: `https://image.tmdb.org/t/p/`. The `/api/title/[type]/[id]` route is a server-side proxy for the detail page.

### Avatar System
- Avatar dosyaları Supabase Storage'a yükleniyor (bucket: `Avatars`)
- Supabase public URL veritabanına kaydediliyor (`avatarUrl` on User)
- Crop localStorage'da YOK — canvas ile kırpılıp upload ediliyor
- Avatar değişince `afterwatch_avatar_changed` CustomEvent dispatch ediliyor (`detail.avatarUrl`)
- **Default avatar:** `public/default_pp.svg` — tüm avatar render'larında fallback olarak kullanılıyor
- **Avatar rendering:** `<img>` tag kullanılıyor (eski CSS backgroundImage kaldırıldı)

### Styling
Tailwind CSS v4 with inline `style` objects used extensively in large components (TopNav, title page). No CSS modules. Dark theme only (`#030712` base background).

### Home Page
- Large search bar (TMDB multi-search, results sorted by popularity)
- **Top Commenters** panel: desktop only, absolute positioned right side, dark neutral card (`rgba(10,12,18,0.95)`)
  - Always 5 slots: real data + skeleton placeholders
  - `/api/top-commenters` — `prisma.comment.groupBy` by userId, top 5
  - Clicking a commenter navigates to `/user/[username]`
  - "TOP COMMENTERS ›" başlığına tıklayınca `/leaderboard`'a gidiyor
  - Empty state: semi-transparent overlay (`rgba(3,7,18,0.72)`) + "No comments yet / Be the first to comment!" + "Start Commenting" button → `/discover`

### Leaderboard (`/leaderboard`)
- Yorum atan tüm kullanıcılar yorum sayısına göre sıralı
- Sayfa 1: ilk 100 kişi; sayfa 2+: 500'er kişi
- İlk 3 slot her zaman gösteriliyor (yorum yoksa silüet/empty)
- Rank 1-3: 🥇🥈🥉 + renkli border; diğerleri: numara
- Her satır `/user/[username]`'e tıklanabilir
- Avatar crop localStorage'dan okunuyor (diğer sayfalarla tutarlı)
- "Spam activity will result in a permanent ban." uyarısı başlık altında

### Rate Limiting (`lib/rateLimit.ts`)
- `rate-limiter-flexible` paketi, `RateLimiterMemory` (single process; multi-instance için RateLimiterRedis'e geç)
- login: 10/15dk IP | send-code: 5/saat IP | forgot-password: 3/saat IP | signup: 10/15dk IP
- comments: 5/dk user | likes: 30/dk user | reports: 10/saat user | check-username: 30/dk IP
- 429 dönünce `showRateLimitToast()` ile sağ üstte kırmızı toast gösteriliyor (`app/RateLimitToast.tsx`)

### Comment Section
- İlk 25 root yorum gösteriliyor; "Load more (N remaining)" butonu her basışta 25 daha ekliyor
- Sort veya sezon/bölüm değişince visibleCount 25'e sıfırlanıyor
- Yorum input alanı ayrı `CommentInput.tsx` component'inde (memo) — typing sırasında tüm sayfa re-render olmaz

### Mobile / iOS Safari
- Breakpoint: 900px — `isMobile` state via `window.innerWidth <= 900`
- `viewport` meta: `maximumScale: 1, userScalable: false` (in `layout.tsx`)
- `globals.css`: `input, textarea, select { font-size: max(16px, 1em) !important }` — prevents iOS auto-zoom
- All inputs/textareas have `fontSize: 16` inline as well
- CommentCard reply indent: `marginLeft: 52` → `24` on mobile (receives `isMobile` prop from title page)
- **Login/signup modal:** `alignItems: flex-start` + `padding: 80px 12px 12px 16px` on mobile — klavye açılınca modal kaymaması için
- **Title page (mobile):** sidebar gizlenir (poster, episode still, overview yok); genres gizlenir; episode seçimi bottom sheet ile yapılır
  - Bottom sheet: `showEpisodeSheet` state, comments üstünde `S1 · E1` butonu, tıklayınca floating modal (rounded, side margins)
  - `window.scrollTo(0, 0)` — sayfa açılınca en üstten başlar

### Forgot Password Flow
- TopNav login modal'da "Forgot password?" linki → modal içinde forgot view açılır (ayrı sayfa değil)
- `POST /api/forgot-password` — email ile user bulur, `PasswordResetToken` oluşturur (1 saat geçerli), Gmail ile link gönderir
- `POST /api/reset-password` — token doğrular, şifreyi günceller, token'ı siler
- Reset sayfası: `app/reset-password/page.tsx` — token URL param'dan alınır
- Email: `afterwatchco@gmail.com` (Gmail app password ile nodemailer)
- Env vars: `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `NEXT_PUBLIC_BASE_URL`
- **ÖNEMLİ:** `NEXT_PUBLIC_BASE_URL` set edilmezse reset linkleri `localhost:3000`'e gider
- Token bulunamazsa kullanıcıya bilgi vermez (user enumeration önlemi)
- Success state: yeşil checkmark ikonu + "Check your inbox" başlığı + açıklama metni

### TopNav Modal States (login/signup)
- Login success: yeşil checkmark + "Welcome back, {username}!" + spinner → otomatik kapanır
- Signup success: aynı tasarım
- Forgot password sent: yeşil checkmark + "Check your inbox" + açıklama
- **Debug için:** React DevTools Components sekmesinde TopNav state'ini direkt değiştir (`showLogin: true`, `forgotStatus: "sent"` vb.)

### Signup Form UX
- 2 aşamalı: form → verify (6 haneli OTP)
- Username field: 400ms debounce → `GET /api/check-username` → ✓ (yeşil) / ✗ (kırmızı) + mesaj. Validation: 3-30 karakter, sadece `[a-zA-Z0-9_]`
- Password field: `< 6` → "✗ At least 6 characters" (kırmızı); `≥ 6` → "✓ At least 6 characters" + sağda 3 segmentli güç barı (Weak/Medium/Strong)
  - Weak: variety < 2 veya uzunluk < 8; Medium: 8+ karakter ve 2+ tip; Strong: 12+ karakter ve 3+ tip
- Confirm password field: eşleşince "✓ Passwords match" (yeşil), eşleşmeyince "Passwords do not match" (kırmızı)
- `handleSendCode` client-side guard: usernameStatus taken/invalid ise veya şifreler uyuşmuyorsa block eder

### TopNav Search
- Arrow key navigation: `handleKeyDown` → `highlightIndex` state
- `dropdownRef` ile highlighted item otomatik `scrollIntoView({ block: "nearest" })`
- **Desktop**: 240px wide search bar in nav, dropdown results
- **Mobile**: search icon only in nav; tapping opens full-screen overlay (`position: fixed`, `zIndex: 5000`, `background: #030712`) with inline TMDB fetch + vertical list results + Cancel button. Does NOT navigate to `/search` page.

### Known Issues / TODOs
- Profile page: "Edit profile" and "Change password" buttons are stubs (console.log only)
- Global Chat Room: noted in TODO.md for future (requires WebSocket/Pusher)
- `NEXT_PUBLIC_BASE_URL` Vercel'e eklenmeli, yoksa forgot password linkleri localhost'a gider

### Production Deploy
- **Domain:** `afterwatch.net` (Porkbun'dan alındı, Vercel'e bağlandı)
- **Hosting:** Vercel (Hobby plan)
- **DB:** Neon PostgreSQL
- **Storage:** Supabase (avatarlar)
- **Git email:** Commit'ler `maegellea@gmail.com` ile atılmalı — aksi halde Vercel "Deployment Blocked" verir
- **Vercel env vars:** DATABASE_URL (başında boşluk olmamasına dikkat), AUTH_SECRET, NEXT_PUBLIC_TMDB_API_KEY, GMAIL_USER, GMAIL_APP_PASSWORD, SUPABASE_URL, SUPABASE_SERVICE_KEY, SUPABASE_BUCKET, NEXT_PUBLIC_BASE_URL

### Commit Rules
- **Never commit without user explicitly asking.** Always wait for "commit at" instruction.

### TopNav
- Nav links: **My List** (left), **Discover** (right) — desktop shows text; **mobile shows icon-only** (bookmark SVG / compass SVG) to save space
- Slogan "JUST COMMENT, NOTHING MORE..." centered in nav (desktop only)
- Search bar: 240px wide, SVG magnifier icon, dropdown same width as input, results sorted by popularity
- Bell icon for notifications — polls `/api/notifications` every 15 seconds
- Avatar crop rendered via `afterwatch_avatarCrop_{username}` localStorage key
- Profile dropdown: pfp + username header is clickable (navigates to `/user/[username]`)
- Auth buttons (Login/Sign up): smaller padding + height on mobile to prevent nav overflow

### Profile Page User Search (mobile)
- Desktop: `position: fixed` search bar at top right (`top: 84, right: 192, width: 220`)
- Mobile: magnifying glass icon button (right-aligned, top of content). Tap → expands to 200px input, auto-focused. `onBlur` with empty query → collapses back to icon. Result tap uses `onMouseDown` to fire before `onBlur`.
- State: `showMobileUserSearch` + `mobileUserSearchInputRef`

### Profile Page (`/user/[username]`) — unified
- `/profile` redirects to `/user/[username]` for the logged-in user
- `isOwn = authUser.username === username` — same page, two modes
- **Own profile**: avatar change/crop (same modal flow as before), favorites add/remove, no back button
- **Others' profile**: read-only, avatar click → lightbox, back button shown
- Avatar click own: if no photo → upload modal; if photo → options modal (Adjust / Upload new / Remove)
- Crop boundary clamped — image cannot be dragged outside the circle
- `DELETE /api/profile/avatar` removes avatar from DB and disk
- TopNav "Profile" link → `/user/[username]`

### Favorite Titles
- DB model: `FavoriteTitle` (userId, tmdbId, mediaType, title, posterPath, createdAt); `@@unique([userId, tmdbId, mediaType])`
- Max 8 per user; enforced server-side
- Card design: pill shape, blurred poster as background, dark overlay, title text on top
- Own profile: "+ Add" button → inline TMDB search (300ms debounce, 6 results), click to add; × to remove
- Others' profile: read-only cards; section hidden if no favorites

### Discover Page
- Search bar filters out posterless results, sorts by popularity
- Each section shows max 16 items; clicking title navigates to `/discover/[category]`
- Category pages: `popular`, `top-series`, `top-anime`, `top-movies` — fetches 5 pages from TMDB
- Card hover: title overlay (gradient) + arrow button bottom-right
- Watchlist button: SVG icons; in-list state is blue (`#2563eb`)

### Title Detail Page (`/title/[type]/[id]`)
- TV shows: clicking a season auto-selects Episode 1
- Comments: heart like button (DB-backed likes), word-wrap enforced
- Comment/reply cards separated by subtle dividers (`rgba(255,255,255,0.06)`)
- 3-dot menu: opens to the **left** of the button, top-aligned. Options: Edit, Delete, Hide, Report (sub-menu: Inappropriate / Spoiler)
- Delete confirmation: centered modal with `backdrop-filter: blur(6px)` + dark overlay — not inline in popup
- Comment card extracted to `CommentCard.tsx` with `React.memo` — pre-computed boolean props per card
- **Not logged in state**: comment input area shows with `filter: blur(1.2px)` + centered "Login" button on top; clicking dispatches `afterwatch_open_login`

### Popup / Modal Close Behavior
All modal backdrops use `onMouseDown` (not `onClick`) to close — prevents accidental close when user clicks inside and drags outside (mousedown inside + mouseup outside would fire `onClick` on backdrop).
- Login modal backdrop: `onMouseDown`
- Signup modal backdrop: `onMouseDown`
- Delete confirm modal backdrop: `onMouseDown`
- Inner modal content always has `onMouseDown={(e) => e.stopPropagation()}`

### Responsive Design
All pages are mobile-responsive with breakpoint at 900px (`isMobile` state via `window.innerWidth <= 900`):
- Font sizes, paddings, grid columns scale down on mobile
- Home page search button shows icon-only on mobile
- TopNav height: 70px desktop / 56px mobile (used in `calc(100vh - Xpx)` for page min-heights)
- TopNav mobile: icon-only nav links, smaller auth buttons, search opens full-screen overlay
- Login/signup modal on mobile: `width: min(360px, 88vw)`, reduced padding/gap/input heights, `justifyContent: flex-start` to align left
- Title page: `flexDirection: column` on mobile, sidebar stacks below poster, `width: 95%` centered
- Leaderboard + reset-password: `isMobile` state added, nav height used in minHeight calc
- Search page (`/search`): vertical list layout (not card grid), search input always visible with debounced URL update

## Local PostgreSQL Setup (Windows)

PostgreSQL is installed via **zip archive** (not the installer) due to cluster init issues with the official installer on this machine.

- **Program files**: `C:\pgsql`
- **Data directory**: `C:\pgdata`
- **Service name**: `postgresql` (registered as Windows service, starts automatically)
- **Port**: `5432`
- **User**: `postgres`
- **Database**: `afterwatch`
- **`DATABASE_URL`** uses `127.0.0.1` instead of `localhost` (Prisma couldn't resolve `localhost` on this machine)

### If PostgreSQL is not running
```powershell
# Check status
Get-Service -Name "postgresql"

# Start manually (run as Administrator)
Start-Service postgresql

# Or via pg_ctl
& "C:\pgsql\bin\pg_ctl.exe" -D "C:\pgdata" start
```

### Applied Migrations
All migrations up to `20260401152341_add_email_verification` have been applied.
- `add_user_createdAt` — createdAt on User
- `add_report_model` — Report model (userId, commentId, reason; unique per user+comment)
- `add_favorite_titles` — FavoriteTitle model (userId, tmdbId, mediaType, title, posterPath)
- `add_password_reset_token` — PasswordResetToken model (token, userId, expiresAt)
- `add_email_verification` — EmailVerification model (email, code, expiresAt); used for signup flow
