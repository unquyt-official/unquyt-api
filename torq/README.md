# Torq

Gym management and AI coaching for independent gyms. See [../PLAN.md](../PLAN.md) for the roadmap.

## Stack
Next.js 16 · TypeScript · Tailwind CSS 4 · shadcn/ui · Supabase (Postgres + Auth) · Prisma 6

## Getting started
1. `npm install`
2. Copy `.env.example` to `.env` and fill in your Supabase keys.
3. `npm run db:migrate` to create the tables in Supabase.
4. `npm run dev`, then open http://localhost:3000

## Scripts
| Script | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm run db:migrate` | Create and apply a database migration |
| `npm run db:studio` | Browse the database in Prisma Studio |
