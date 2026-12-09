# Movie Box

Diário de filmes do grupo (estilo Letterboxd, MVP): buscar no TMDB, notar, resumir e comentar.

Link **public** no celular: cada pessoa escolhe Amanda / Ana Clara / Gustavo e digita o **PIN** dela (secret `MOVIE_BOX_PROFILE_PINS`).

Formato do secret: `amanda=....;ana-clara=....;gustavo=....`

## Stack

- Next.js (App Router)
- Postgres em produção (`cursor-app.json` + `migrations/`); PGlite local
- Sessão por cookie assinada após PIN
- TMDB via `TMDB_API_KEY`

## Local

```bash
env -u DATABASE_URL npm run dev
```

Sem `TMDB_API_KEY`, a busca usa um catálogo de exemplo.

## Scripts

- `npm run dev` — servidor local
- `npm run build` — build + migrate (migrate só com `DATABASE_URL`)

<!-- publish-bump 2026-12-09T03:25Z -->
