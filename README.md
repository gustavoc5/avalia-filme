# Movie Box

Diário de filmes do grupo (estilo Letterboxd, MVP): buscar no TMDB, notar, resumir e comentar.

## Stack

- Next.js (App Router)
- Postgres em produção (`cursor-app.json` + `migrations/`); PGlite local
- Identidade Cursor (`cursor/identity.ts`) — app privado/team
- TMDB via `TMDB_API_KEY`

## Local

```bash
env -u DATABASE_URL npm run dev
```

Sem `TMDB_API_KEY`, a busca usa um catálogo de exemplo.

## Scripts

- `npm run dev` — servidor local
- `npm run build` — build + migrate (migrate só com `DATABASE_URL`)
