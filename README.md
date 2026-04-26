# Finance Planner

Personal financial planner for Israeli users. Mobile-first, RTL-aware, LLM-powered document extraction and proactive planning.

## Quick Start

### Prerequisites

- Node.js 22+
- pnpm 9+
- Docker (for local dev services)

### Local Development

```bash
# Install dependencies
pnpm install

# Start infrastructure (Postgres, Minio, Mem0, Qdrant)
docker compose up -d

# Copy env and configure
cp .env.example .env.local
# Edit .env.local with your Clerk and LiteLLM keys

# Run migrations
pnpm db:migrate

# Start dev server
pnpm dev
```

### Commands

| Command | Description |
|---|---|
| `pnpm dev` | Start dev server (Turbopack) |
| `pnpm build` | Production build |
| `pnpm test` | Run tests |
| `pnpm lint` | Biome check |
| `pnpm typecheck` | TypeScript type check |
| `pnpm db:generate` | Generate Drizzle migrations |
| `pnpm db:migrate` | Apply migrations |
| `pnpm db:studio` | Open Drizzle Studio |

## Architecture

See `docs/superpowers/specs/2026-04-26-finance-platform-design.md` for the full design spec.

- **Stack:** Next.js 15 App Router, TypeScript (strict), Drizzle ORM, Postgres 16 + pgvector
- **Auth:** Clerk
- **LLM:** LiteLLM proxy (model-agnostic)
- **Memory:** Mem0
- **UI:** shadcn/ui + Tailwind + RTL (next-intl)
