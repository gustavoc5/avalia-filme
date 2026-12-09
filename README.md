# Movie Box

Diário de filmes do grupo (estilo Letterboxd, MVP): buscar no TMDB, notar, resumir e comentar.

Link **public** no celular: cada pessoa escolhe Amanda / Ana Clara / Gustavo e digita o **PIN** dela.

Secrets:
- `MOVIE_BOX_PROFILE_PINS` — preferido: `amanda=........;ana-clara=........;gustavo=........` (mín. 8 chars). Também aceita nomes com maiúsculas/`Ana Clara`, `:` no lugar de `=`, ou JSON.
- `MOVIE_BOX_SESSION_SECRET` — string longa aleatória para assinar a sessão (obrigatório em produção)
- `TMDB_API_KEY` — catálogo ao vivo

Depois de editar um secret no Grok Build, use **Apply** (ou republicar) para o runtime ao vivo carregar o valor novo.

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
