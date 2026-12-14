# Master Alpha Search — CS 4400 Phase IV

A research tracker for quantitative trading ideas. Structured research data (ideas, backtest runs, datasets, code links, decisions) lives in **PostgreSQL**; flexible research notebook entries and templates live in **MongoDB**.

**Stack:** Next.js 16 (React UI + API routes) · PostgreSQL (Neon) · MongoDB (Atlas)

## Requirements
- Node.js 20.9 or newer (npm comes with it)
- A PostgreSQL database and a MongoDB database (free tiers of Neon and MongoDB Atlas work)

## Setup
```bash
npm install
cp .env.example .env.local     # then paste your two connection strings into .env.local
npm run db:reset               # creates the 7 SQL tables and loads seed data
npm run nosql:seed             # loads 400 notebook entries + 3 templates into MongoDB
npm run nosql:indexes          # creates the two secondary indexes
npm run dev                    # open http://localhost:3000
```
Optional: `npm run nosql:explain` shows how the `tag_feed` index changes the query plan (collection scan vs. index scan).

## Where things are
| Part | Location |
|---|---|
| Frontend (pages and components) | `app/page.tsx`, `app/components/` |
| Backend API routes | `app/api/` (`ideas`, `runs`, `dashboard`, `notes`) |
| Database connections | `lib/db.ts` |
| SQL schema / seed data | `sql/schema.sql`, `sql/seed.sql` (run by `scripts/run-sql.mjs`) |
| NoSQL seed / indexes / explain | `nosql/seed.mjs`, `nosql/indexes.mjs`, `nosql/explain.mjs` |

## Scripts
| Command | What it does |
|---|---|
| `npm run db:reset` | Rebuilds the SQL tables and reloads the seed data (**erases SQL data**) |
| `npm run nosql:seed` | Reloads MongoDB notes and templates (**erases MongoDB data**) |
| `npm run nosql:indexes` | Creates the `idea_timeline` and `tag_feed` indexes |
| `npm run nosql:explain` | Compares the tag query with and without its index |