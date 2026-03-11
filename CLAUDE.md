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
| `/api/comments` | GET, POST, DELETE | GET supports `?id=&type=&season=&episode=`; DELETE has no auth check (known bug) |
| `/api/login` | POST | Returns JWT cookie |
| `/api/logout` | POST | Clears cookie |
| `/api/me` | GET | Returns current user from JWT |
| `/api/signup` | POST | Creates user, returns JWT cookie |
| `/api/my-list` | GET, POST | Watchlist CRUD |
| `/api/profile/avatar` | POST | Avatar upload |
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
- Comment DELETE endpoint has no ownership check — any authenticated user can delete any comment
- Likes are client-side only (no `likes` field in DB)
- Nav links: Movies, Series, Anime, People have no routes yet
- `app/api/watchlist/route.ts` may duplicate `app/api/my-list/route.ts`
