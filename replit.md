# SmartCommute India

## Overview

A full-stack map-first commuting platform for Indian cities (focused on Mumbai). Features real-time transit tracking, AI-powered route optimization, crowdsourced traffic violation reporting, carpool matching, and an analytics dashboard.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifacts/smartcommute), Tailwind CSS, react-leaflet for maps, Recharts for charts
- **API framework**: Express 5 (artifacts/api-server)
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Auth**: JWT (jsonwebtoken + bcryptjs)
- **Maps**: OpenStreetMap via Leaflet (react-leaflet)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec (note: after codegen, manually fix `lib/api-zod/src/index.ts` to only export `./generated/api`)
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Pages

- `/` — Home: Fullscreen map (Mumbai) with route planner, transit vehicles, report markers
- `/dashboard` — Analytics: Stats, commute trends chart, violations by category, traffic density
- `/report` — Report Violation: Submit traffic violations, browse existing reports
- `/carpool` — Carpool: Browse/create carpool listings, find matches
- `/profile` — User Profile: JWT auth (register/login), gamification points

## API Routes

- `POST /api/auth/register` — Register new user
- `POST /api/auth/login` — Login
- `POST /api/routes/optimize` — Get optimized route options (simulated)
- `GET/POST /api/reports` — List/create violation reports
- `GET /api/reports/:id` — Get single report
- `GET/POST /api/carpool` — List/create carpool listings
- `POST /api/carpool/matches` — Find carpool matches
- `GET /api/analytics/summary` — Dashboard stats
- `GET /api/analytics/traffic-heatmap` — Heatmap data (simulated)
- `GET /api/analytics/reports-by-category` — Violations breakdown
- `GET /api/analytics/commute-trends` — 7-day commute trends
- `GET /api/transit/vehicles` — Live transit vehicle positions (simulated, refreshes every 5s)

## Important Notes

- The orval codegen generates a `lib/api-zod/src/index.ts` with both `./generated/api` and `./generated/types` exports — this causes duplicate export conflicts. After running codegen, manually set `index.ts` to only `export * from "./generated/api";`
- Transit vehicle positions are simulated (sine wave movement) — updates every 5 seconds
- Route optimization is simulated using fuzzy city coordinate matching

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
