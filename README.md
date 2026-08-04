# WebAdmin — Веб-администратор для NitrosBase

> Vue 3 + TypeScript + Vite 8 SPA для администрирования СУБД NitrosBase.
> Переписывается с Vue 2 + Vue CLI проекта `nbutils/WebAdmin`.

## Быстрый старт

```sh
npm install       # Установка зависимостей
npm run dev       # Dev-сервер → http://localhost:5173/
npm run build     # Type-check + production-сборка
npm run preview   # Превью production-сборки
```

## Качество

```sh
npm run type-check   # vue-tsc проверка типов
npm run lint         # oxlint + eslint
npm run format       # prettier --write src/
```

## Архитектура

```
src/
├── api/client.ts       # Axios instance + API-функции (cmd: 1–17)
├── assets/main.css     # Глобальные стили
├── components/
│   ├── LeftMenu.vue     # Виртуальное дерево меню (lvl1–lvl6)
│   └── ...              # В процессе миграции из старого проекта
├── plugins/vuetify.ts  # Настройка Vuetify 3
├── router/index.ts     # Роутер hash-mode + auth guard
├── stores/app.ts       # Pinia store (auth, список БД, дерево меню)
├── types/index.ts      # TypeScript интерфейсы
├── views/
│   ├── LoginView.vue   # Страница авторизации
│   └── HomeView.vue    # Главная панель
├── App.vue             # Корневой компонент
└── main.ts             # Точка входа
```

## Протокол API

| cmd | Метод | Описание |
|-----|-------|----------|
| 17  | `login()` | Авторизация → token |
| 7   | `loadDBList()` | Список БД → guid + dblist |
| 8   | `loadTables()` | Таблицы для БД |
| 11  | `createIdconnect()` | Создать соединение вкладки |
| 14  | `closeIdconnect()` | Закрыть соединение вкладки |
| 15  | `RunActiveTab` | Выполнить SQL |

Базовый URL: `http://127.0.0.1:8008/api3` (настраивается в `api/client.ts`).

## Спецификация

Полная спецификация: [`ТЗ_WebAdmin.md`](./ТЗ_WebAdmin.md) (791 строка).

## Статус миграции

| Компонент (Vue 2) | Статус | Файл (Vue 3) |
|-------------------|--------|--------------|
| `common.js` (888L) | ✅ Перенесён | `stores/app.ts` + `api/client.ts` |
| `Login.vue` (255L) | ✅ Перенесён | `LoginView.vue` |
| `Home.vue` (3116L) | 🚧 Начато (275L) | `HomeView.vue` |
| `left-menu.vue` (1538L) | ✅ Перенесён | `LeftMenu.vue` |
| `query-tab-content.vue` (~500L) | ✅ Перенесён | `HomeView.vue` (вкладки + `SqlEditor` + `ResultGrid`) |
| `edit-table-content.vue` (1128L) | ✅ Перенесён | `EditTable.vue` (create + edit + ALTER) |
| `edit-table-vuetify.vue` (890L) | ✅ Перенесён | `EditTable.vue` (тот же компонент) |
| `edit-index-content.vue` (131L) | ✅ Перенесён | `EditIndex.vue` |
| `edit-index-vuetify.vue` (157L) | ✅ Перенесён | `EditIndex.vue` (тот же компонент) |
| `diagram.vue` (1057L) | ❌ Не начато | — |
| `monitor.vue` (~843L) | ❌ Не начато | — |
| `grid.vue` (612L) | ✅ Перенесён | `ResultGrid.vue` (AG Grid) |
| `search.vue` (301L) | ❌ Не начато | — |

## Связанные проекты

- Старый проект: `G:\skilbox\nbutils\WebAdmin` (Vue 2 + Vue CLI + Yarn PnP)
- Репозиторий: `https://github.com/gitnitrosbase/nbutils.git`
