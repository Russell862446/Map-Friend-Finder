# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + Tailwind CSS v4 + shadcn/ui
- **Map**: react-leaflet + leaflet

## App: Family Location

A real-time family and friends location sharing web app.

### Features
- Create or join a group via invite code
- Share live GPS location (every 30 seconds)
- See all group members on an interactive map with colored pins
- Floating ghost overlay panel showing member list with country flags — auto-hides after 5 seconds, tap to show again
- Settings page with invite code sharing and profile customization

### Flow
1. On first visit, user is redirected to /join to create or join a group
2. Device ID stored in localStorage (`loc_device_id`), group ID in `loc_group_id`
3. /join: Create group (gets invite code) or join existing (enter 6-char code)
4. /: Full-screen map with live member locations, floating overlay panel
5. /settings: View invite code, change name/avatar color

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   └── location-share/     # React + Vite frontend (Family Location app)
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Database Schema

- `users` — deviceId, name, avatarColor
- `groups` — name, inviteCode, createdByUserId
- `group_members` — groupId, userId
- `locations` — userId, groupId, lat, lng, country, countryCode, city, updatedAt

## API Endpoints

- `GET /api/users/me?deviceId=&name=` — get or create user
- `PATCH /api/users/:userId` — update name/color
- `GET /api/groups?userId=` — list user's groups
- `POST /api/groups` — create group
- `POST /api/groups/join` — join group by invite code
- `GET /api/groups/:groupId` — get group details
- `GET /api/groups/:groupId/members` — list members
- `POST /api/locations` — update user location
- `GET /api/locations/:groupId` — get all member locations for group

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

- **Always typecheck from the root** — run `pnpm run typecheck`
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references
- `pnpm --filter @workspace/api-spec run codegen` — re-generate React Query hooks + Zod schemas

## Packages

### `artifacts/location-share` (`@workspace/location-share`)

React + Vite frontend. Routes: `/` (map), `/join` (onboarding), `/settings`.

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes in `src/routes/`.

### `lib/db` (`@workspace/db`)

Database layer. Push schema: `pnpm --filter @workspace/db run push`
