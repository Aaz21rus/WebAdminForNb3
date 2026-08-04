# WebAdmin — Refact Agent Guide

> Vue 3 + TypeScript + Vite 8 SPA for NitrosBase database administration.

## Quick Start

```sh
npm install          # Install dependencies
npm run dev          # Dev server → http://localhost:5173/
npm run build        # Type-check + production build
npm run preview      # Preview production build
```

## Quality Gates

```sh
npm run type-check   # vue-tsc type checking
npm run lint         # oxlint + eslint
npm run format       # prettier --write src/
```

## Architecture

```
src/
├── api/client.ts       # Axios instance + API functions (cmd: 1–17)
├── assets/main.css     # Global styles
├── components/
│   ├── LeftMenu.vue     # Virtual-scroll tree menu (lvl1–lvl6)
│   └── ...              # To be migrated from old project
├── plugins/vuetify.ts  # Vuetify 3 setup
├── router/index.ts     # Hash-mode router + auth guard
├── stores/app.ts       # Pinia store (auth, DB list, menu tree)
├── types/index.ts      # TypeScript interfaces (API responses, MenuNode, etc.)
├── views/
│   ├── LoginView.vue   # Login page (cmd:17)
│   └── HomeView.vue    # Main dashboard
├── App.vue             # Root component
└── main.ts             # App entry point
```

## Key Conventions

- **State management**: Pinia store (`stores/app.ts` — the single source of truth)
- **API layer**: All calls go through `api/client.ts`, typed responses in `types/index.ts`
- **Auth guard**: Router `beforeEach` checks `store.isAuthenticated`
- **Error handling**: Axios interceptor handles `err: 401` → automatic logout
- **Menu tree**: Virtual-scroll optical tree (`LeftMenu.vue`), flat list built from `store.menuList`

## API Protocol

| cmd | Method | Description |
|-----|--------|-------------|
| 17  | `login()` | Auth → returns token |
| 7   | `loadDBList()` | List databases → guid + dblist |
| 8   | `loadTables()` | Load tables for a DB |
| 11  | `createIdconnect()` | Create tab connection |
| 14  | `closeIdconnect()` | Close tab connection |
| 15  | `RunActiveTab` | Execute SQL |

Base URL: `http://127.0.0.1:8008/api3` (configurable in `api/client.ts`).

## Spec Reference

Full technical specification: [`ТЗ_WebAdmin.md`](./ТЗ_WebAdmin.md) (791 lines).
Key sections when working on features:

- Section 4.2 — **API command reference** (cmd table)
- Section 4.3 — **Error codes** (err: 0=success, 1=info, 2=port busy, 104=exec error, 301=server restart, 401=unauthorized)
- Section 5 — **Functional modules** (login, home, query, edit table, diagram, monitor)
- Section 3.2 — **Route map** (hash mode: `/login`, `/home`)

## Migration from Vue 2

**Status**: 7/13 components migrated (~54%)

| Component (Vue 2) | Status | File (Vue 3) |
|-------------------|--------|--------------|
| `common.js` (888L) | ✅ Done | `stores/app.ts` + `api/client.ts` |
| `Login.vue` (255L) | ✅ Done | `LoginView.vue` |
| `Home.vue` (3116L) | 🚧 Started (275L) | `HomeView.vue` |
| `left-menu.vue` (1538L) | ✅ Done | `LeftMenu.vue` |
| `query-tab-content.vue` (~500L) | ✅ Done | `HomeView.vue` (вкладки + `SqlEditor` + `ResultGrid`) |
| `edit-table-content.vue` (1128L) | ✅ Done | `EditTable.vue` (create + edit + ALTER) |
| `edit-table-vuetify.vue` (890L) | ✅ Done | `EditTable.vue` (тот же компонент) |
| `edit-index-content.vue` (131L) | ✅ Done | `EditIndex.vue` |
| `edit-index-vuetify.vue` (157L) | ✅ Done | `EditIndex.vue` (тот же компонент) |
| `diagram.vue` (1057L) | ❌ Not started | — |
| `monitor.vue` (~843L) | ❌ Not started | — |
| `grid.vue` (612L) | ✅ Done | `ResultGrid.vue` (AG Grid) |
| `search.vue` (301L) | ❌ Not started | — |

**Реализованные команды меню**: Create / Open / Refresh / Stop / Start / Backup / Restore / Delete / Database info / Contacts / Query (New/Close/Open/Save + hotkeys) / Create table (script) / Select top 1000 / Modify structure / Create index / Delete index.

**Дополнительно**: сохранение вкладок (sessionStorage), тёмная тема GitHub Dark (CSS-переменные + CodeMirror + AG Grid + контекстное меню).

Use the `/migrate-checklist` command to see this table in-chat.

## Cleanup Notes

- **22 orphaned packages** (Element Plus, VueUse, Lodash, Dayjs, etc.) removed via `npm prune` on 2026-07-13
- If you see `extraneous` warnings, run `npm prune` to clean
- Node.js version requirement: `>=20.0.0` (currently using v20.19.2)

When migrating components:
1. Replace Vue 2 options API → Vue 3 Composition API (`<script setup lang="ts">`)
2. Replace `vue-js-modal` → Vuetify `v-dialog`
3. Replace `vue2-ace-editor` → native `<textarea>` or CodeMirror 6
4. Replace `jqwidgets` tables → Vuetify `v-data-table` or virtual-scroller
5. All API logic goes through `stores/app.ts` + `api/client.ts` (not inline in components)
6. All types go in `types/index.ts`
