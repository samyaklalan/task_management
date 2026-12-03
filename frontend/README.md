# Task Management: frontend

Next.js (React) + Tailwind CSS. Design: direction A, "Calm workspace". The API contract is `docs/api.md`; section 14 is how this app uses it.

## Run it

Needs Node.js 20 or newer.

```bash
cd frontend
npm ci              # exact versions from package-lock.json
npm run dev         # http://localhost:3000
```

Production: `npm run build && npm start`.

## Checks

```bash
npm run typecheck && npm run lint && npm run build
```