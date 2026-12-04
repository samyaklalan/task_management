# Task Management: frontend

Next.js (React) + Tailwind CSS. Design: direction A, "Calm workspace". The API contract is `docs/api.md`; section 14 is how this app uses it.

## Run it

Needs Node.js 20 or newer, and the backend running (see `backend/`).

```bash
cd frontend
cp .env.example .env.local     # API_BASE_URL = where uvicorn runs, with /api/v1
npm ci                         # exact versions from package-lock.json
npm run dev                    # http://localhost:3000
```

Production: `npm run build && npm start`.

## How it fits together

```
Browser ──/api/v1/...──▶ Next.js BFF (src/app/api/v1/[...path]/route.ts) ──Bearer──▶ FastAPI
         (cookies only)
```

- **The browser never sees a token.** Login and register (`src/app/api/auth/*`) put the access and refresh tokens in httpOnly cookies.
- **The BFF adds the Bearer header.** It refreshes once when the access token has expired, and answers `x-auth-retry` when another tab rotated the refresh token a moment ago (A-11).
- **`src/proxy.ts` only decides where to send the browser** (to /login, or into the app). FastAPI still checks every permission on every request.

## Checks

```bash
npm run typecheck && npm run lint && npm run build
```