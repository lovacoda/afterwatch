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
| `/api/comments` | GET, POST, DELETE | GET supports `?id=&type=&season=&episode=`; DELETE requires auth + ownership |
| `/api/login` | POST | Returns JWT cookie |
| `/api/logout` | POST | Clears cookie |
| `/api/me` | GET | Returns current user from JWT |
| `/api/signup` | POST | Creates user, returns JWT cookie |
| `/api/my-list` | GET, POST | Watchlist CRUD |
| `/api/profile/avatar` | POST, DELETE | POST: upload avatar; DELETE: remove avatar (clears DB + file) |
| `/api/title/[type]/[id]` | GET | TMDB proxy |

### TMDB Integration
TMDB is called directly from the client (not proxied) using `NEXT_PUBLIC_TMDB_API_KEY`. Image base URL: `https://image.tmdb.org/t/p/`. The `/api/title/[type]/[id]` route is a server-side proxy for the detail page.

### Avatar System
- Avatar image stored in DB (`avatarUrl` on User)
- Crop/zoom metadata stored in `localStorage` as `afterwatch_avatarCrop_{username}` → `{ scale, x, y }`
- When crop changes, `afterwatch_avatarCrop_changed` custom event is dispatched so TopNav updates in real time

### Styling
Tailwind CSS v4 with inline `style` objects used extensively in large components (TopNav, title page). No CSS modules. Dark theme only (`#030712` base background).

### Known Issues / TODOs
- Profile page: "Edit profile" and "Change password" buttons are stubs (console.log only)

### TopNav
- Nav links: **My List** (left), **Discover** (right)
- Slogan "JUST COMMENT, NOTHING MORE..." centered in nav (desktop only)
- Search bar: 240px wide, SVG magnifier icon, dropdown same width as input, results sorted by popularity
- Bell icon for notifications — polls `/api/notifications` every 15 seconds
- Avatar crop rendered via `afterwatch_avatarCrop_{username}` localStorage key
- Profile dropdown: pfp + username header is clickable (navigates to `/profile`)

### Profile Page
- Horizontal layout: avatar left, username + stats + buttons right
- Avatar click: if no photo → upload modal; if photo exists → options modal (Adjust / Upload new / Remove)
- Crop boundary clamped — image cannot be dragged outside the circle
- `DELETE /api/profile/avatar` removes avatar from DB and disk

### Discover Page
- Search bar filters out posterless results, sorts by popularity
- Each section shows max 16 items; clicking title navigates to `/discover/[category]`
- Category pages: `popular`, `top-series`, `top-anime`, `top-movies` — fetches 5 pages from TMDB
- Card hover: title overlay (gradient) + arrow button bottom-right
- Watchlist button: SVG icons; in-list state is blue (`#2563eb`)

### Title Detail Page (`/title/[type]/[id]`)
- TV shows: clicking a season auto-selects Episode 1
- Comments: heart like button (DB-backed likes), trash icon delete button, word-wrap enforced
- Comment/reply cards separated by subtle dividers (`rgba(255,255,255,0.06)`)
- 3-dot menu: **Hide** (hides comment client-side), **Report** — positioned absolute top-right of comment content area

### Responsive Design
All pages are mobile-responsive with breakpoint at 900px (`isMobile` state via `window.innerWidth <= 900`):
- Font sizes, paddings, grid columns scale down on mobile
- Home page search button shows icon-only on mobile
- TopNav height: 70px desktop / 56px mobile (used in `calc(100vh - Xpx)` for page min-heights)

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
All migrations up to `20260326185909_add_user_created_at` have been applied. The `add_user_createdAt` migration adds the `createdAt` field to the `User` table (required for "Member since" on the profile page).
