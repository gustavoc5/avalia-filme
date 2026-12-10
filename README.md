# Movie Box

Diário de filmes do grupo (estilo Letterboxd, MVP): buscar no TMDB, notar, resumir e comentar.

No celular: tela **Você é quem?** → Amanda / Ana Clara / Gustavo. Sem conta, sem PIN — o nome fica no `localStorage` do aparelho (confiança do trio; quem tem o link pode escolher qualquer nome).

## Deploy na Netlify (recomendado)

1. Crie um banco **Neon** gratuito → copie a connection string (`sslmode=require`).
2. Pegue uma `TMDB_API_KEY` em [themoviedb.org](https://www.themoviedb.org/settings/api) (opcional; sem ela o app usa catálogo amostra).
3. No [Netlify](https://app.netlify.com): **Add new site → Import an existing project**.
4. Conecte o repo **Origin/Git** `cgg-web/movie-box` (branch `cursor/netlify-honor-profile-f7cc` ou `main` depois do merge).
5. Build settings (o `netlify.toml` já define):
   - Build command: `npm run build`
   - Plugin: `@netlify/plugin-nextjs`
6. **Site configuration → Environment variables** → Add:
   - `DATABASE_URL` = connection string do Neon
   - `TMDB_API_KEY` = sua chave (opcional)
7. Deploy. O `npm run build` roda as migrations em `migrations/` contra o Neon.
8. Abra o link `*.netlify.app` no celular e escolha o nome.

Não precisa de `MOVIE_BOX_PROFILE_PINS` nem `MOVIE_BOX_SESSION_SECRET`.

## Env

| Variável | Obrigatório | Uso |
|---|---|---|
| `DATABASE_URL` | sim (prod) | Postgres/Neon |
| `TMDB_API_KEY` | não | Catálogo ao vivo; senão amostra |
| `DATABASE_URL_UNPOOLED` | não | Neon unpooled só no migrate |

## Stack

- Next.js 15 (App Router) + Netlify Next runtime
- Postgres (Neon na Netlify; PGlite local sem `DATABASE_URL`)
- Identidade honor-based via `localStorage` + `profile_id` no POST

## Local

```bash
env -u DATABASE_URL npm run dev
```

## Scripts

- `npm run dev` — servidor local
- `npm run build` — build + migrate (migrate só com `DATABASE_URL`)
