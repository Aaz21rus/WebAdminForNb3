# Техническое задание: WebAdmin — Веб-администратор для NitrosBase

## 1. Общее описание проекта

**WebAdmin** — это одностраничное веб-приложение (SPA) для администрирования СУБД **NitrosBase**. Проект предоставляет графический интерфейс для управления базами данных, выполнения SQL-запросов, редактирования структуры таблиц, визуализации связей и мониторинга состояния сервера.

### 1.1. Назначение и цели
- Управление базами данных (создание, открытие, остановка, удаление, бэкап, восстановление)
- Выполнение SQL-запросов с отображением результатов
- Редактирование структуры таблиц (создание, изменение, удаление колонок и индексов)
- Визуализация ER-диаграмм (связи между таблицами)
- Мониторинг состояния сервера
- Поддержка множественных вкладок и одновременной работы с несколькими БД

### 1.2. Целевая аудитория
- Администраторы баз данных
- Разработчики, работающие с NitrosBase
- Системные интеграторы

### 1.3. Технические требования к окружению
- **Node.js**: 14.21.3
- **Браузеры**: Chrome, Firefox 52+, Edge (legacy), Safari
- **Разрешение**: от 1024×768
- **Тип**: SPA (Single Page Application)

---

## 2. Стек технологий

### 2.1. Frontend

| Компонент | Технология | Версия | Назначение |
|-----------|-----------|--------|------------|
| Фреймворк | Vue.js | 2.6.12 | Reactive UI framework |
| UI-библиотека | Vuetify | 2.6 | Material Design компоненты |
| Роутинг | Vue Router | 3 | Hash-based routing |
| HTTP-клиент | Axios | 0.18 | API-запросы к серверу |
| Редактор кода | Ace Editor (vue2-ace-editor) | 0.0.15 | Редактор SQL-запросов |
| Таблицы/виджеты | jQWidgets | 13.2 | FlexGrid, ScrollBar, ComboBox |
| Графики | ApexCharts | 4.1 | Статистика и мониторинг |
| Графы | Sigma.js + Graphology | 2.3/0.24 | ER-диаграммы |
| Разделение панелей | Splitpanes | 2.2 | Resizable панели |
| CSS-фреймворк | Bootstrap | 4.5 | Базовая стилизация |
| Модальные окна | vue-js-modal | 2.0 | Модальные диалоги |
| Подтверждения | vue-confirm-dialog | 1.0 | Диалоги подтверждения |
| Бесконечный скролл | vue-infinite-scroll | 2.0 | Подгрузка данных |
| Виртуальный список | vue-virtual-scroll-list | 2.3 | Оптимизация больших списков |
| Скроллбар | jQWidgets ScrollBar | 13.2 | Кастомный скролл в меню |

### 2.2. Backend (серверная часть — внешняя)
- Эндпоинт: `POST /api3`
- Формат: JSON body
- Протокол: HTTP/HTTPS
- Сервер: NitrosBase Administrative Server (не входит в проект)

---

## 3. Архитектура приложения

### 3.1. Структура файлов

```
WebAdmin/
├── public/
│   ├── index.html              # HTML-шаблон
│   └── favicon/                # Иконки сайта
├── src/
│   ├── main.js                 # Точка входа (Vue instance)
│   ├── App.vue                 # Корневой компонент (<router-view>)
│   ├── App2.vue                # Резервная копия Home.vue
│   ├── common.js               # Миксин с общими методами API
│   ├── common copy.js          # Копия common.js
│   ├── utils.js                # Утилиты (uuid, forEach, localStorage)
│   ├── sginner.js              # Компонент спиннера (опечатка в названии)
│   ├── router/
│   │   └── index.js            # Маршруты (/login, /home)
│   ├── plugins/
│   │   ├── axios.js            # Axios-интерцепторы
│   │   └── vuetify.js          # Vuetify настройка
│   ├── views/
│   │   ├── Login.vue           # Страница авторизации
│   │   └── Home.vue            # Главная страница (ядро приложения)
│   └── components/
│       ├── left-menu.vue       # Боковое меню (дерево БД)
│       ├── left-menu2.vue      # Альтернативное меню
│       ├── left-menu copy.vue  # Копия left-menu.vue
│       ├── menu-tree.vue       # Древовидная структура меню
│       ├── query-tab-content.vue # Содержимое вкладки запроса
│       ├── single-request.vue  # Одиночный результат запроса
│       ├── multipule-request.vue # Множественные результаты
│       ├── edit-table-content.vue # Редактор таблицы (jQWidgets)
│       ├── edit-table-vuetify.vue # Редактор таблицы (Vuetify)
│       ├── edit-index-content.vue # Редактор индекса (jQWidgets)
│       ├── edit-index-vuetify.vue # Редактор индекса (Vuetify)
│       ├── diagram.vue         # ER-диаграмма (Sigma.js)
│       ├── modal.vue           # Кастомное модальное окно
│       ├── monitor.vue         # Мониторинг сервера
│       ├── baseComponents/
│       │   ├── button-nav.vue  # Навигационные кнопки
│       │   ├── edgeComp.vue    # Компонент ребра диаграммы
│       │   ├── grid.vue        # Таблица данных (jQWidgets FlexGrid)
│       │   ├── itemComponent.vue # Элемент виртуального списка
│       │   ├── search.vue      # Глобальный поиск по всем БД
│       │   └── spinner.vue     # Индикатор загрузки
│       └── ...другие компоненты
├── vue.config.js               # Конфигурация Vue CLI
├── babel.config.js             # Babel (Firefox 52+ support)
├── postcss.config.js           # PostCSS (CSS variables → static)
├── fix-html.js                 # Фикс для legacy Edge (удаление module/nomodule)
├── package.json                # Зависимости
└── package-lock.json           # Lock-файл
```

### 3.2. Маршрутизация

| Путь | Компонент | Защита | Описание |
|------|-----------|--------|----------|
| `/` | — | — | Редирект → `/login` |
| `/login` | Login.vue | Если есть token → `/home` | Страница входа |
| `/home` | Home.vue | `requiresAuth: true` | Главная панель управления |
| `*` | — | — | Редирект → `/login` |

Режим роутинга: **hash** (`window.location.hash`).

### 3.3. Компонентная модель Home.vue

```
Home.vue (главный экран)
├── v-system-bar (верхняя панель)
│   ├── hsc-menu-bar (меню: Database, Query, Help)
│   │   ├── Database → Create / Open / Refresh / Stop / Start / Backup / Restore / Delete
│   │   ├── Query → New query / Close query / Open file / Save
│   │   └── Help → Info / Contacts / Dark theme
│   └── Панель инструментов (Run, Cancel, Create query)
├── Splitpanes (вертикальное разделение)
│   ├── Pane 13% → LeftMenu.vue (дерево БД)
│   │   ├── lvl1 — БД (dbname, port, run status)
│   │   ├── lvl2 — Tables / Другие категории
│   │   ├── lvl3 — Таблицы
│   │   ├── lvl4 — Columns / Indices
│   │   ├── lvl5 — Поля / Индексы
│   │   └── lvl6 — Поля индекса
│   │   └── Контекстное меню (Right-click)
│   └── Pane 87% → VTabs (вкладки)
│       └── VTabItem → query-tab-content.vue
│           ├── VueAceEditor (SQL редактор)
│           ├── Splitpanes (горизонтальное разделение)
│           │   ├── Верхняя панель — редактор
│           │   └── Нижняя панель — результаты
│           │       ├── SingleRequest (один результат)
│           │       └── multipule (несколько результатов)
│           └── Status bar (внизу)
├── Модальные окна:
│   ├── create-database
│   ├── open-database
│   ├── choosePort / choosePortStart / choosePortOpen
│   ├── backup-database / restore-database
│   ├── create-table / create-index / create-edge
│   ├── delete-database / delete-table / delete-index
│   ├── db-info / contacts
│   └── monitoring
└── vue-confirm-dialog (глобальный диалог подтверждения)
```

---

## 4. API-интеграция

### 4.1. Эндпоинт
```
POST {baseUrl}/api3
Content-Type: application/json
```
`baseUrl` по умолчанию: `""` (относительный путь, тот же origin).

### 4.2. Команды API

| cmd | Метод | Назначение | Параметры |
|-----|-------|-----------|-----------|
| 1 | `OpenDatabase` | Открыть/запустить БД | port, dbname, dbpath, guid |
| 3 | `CreateDatabase` | Создать БД | port, dbname, dbpath, guid |
| 4 | `StopDb`/`CloseDb` | Остановить/закрыть БД | port, dbname, dbpath, guid |
| 5 | `BackupDb` | Бэкап БД | port, dbname, dbpath, backuppath, guid |
| 6 | `RestoreDb` | Восстановить БД | port, dbname, dbpath, backuppath, guid |
| 7 | `LoadDBListFromServer` | Получить список БД | guid, token |
| 8 | `LoadDbFromServer` | Загрузить таблицы БД | port, sql, idconnect, guid, token |
| 11 | `createIdconnect` | Создать соединение | guid, token → idconnect |
| 12 | `cancelRequest` | Отменить запрос | idconnect, guid, token, queryNumber |
| 14 | `closeIdconnect` | Закрыть соединение | nums (idconnect), guid, token |
| 15 | `RunActiveTab` / `ExecScript` | Выполнить SQL | port, sql, idconnect, guid, token, queryNumber |
| 16 | `RunActiveTab` (status) | Проверить статус запроса | idconnect, guid, token, queryNumber → ready: 0/1 |
| 17 | `handleLogin` | Авторизация | login, password → token |

### 4.3. Ответы сервера

```json
// Успешный ответ
{ "data": [...], "list": [...], "guid": "...", "trial": false, ... }

// Ошибка
{ "err": 301, "msg": "Administrative server restarted" }
{ "err": 401, "msg": "Unauthorized" }
{ "err": 1, "msg": "Database already open on port ..." }
{ "err": 2, "msg": "Port is busy" }
```

| err | Значение | Действие клиента |
|-----|---------|------------------|
| 0 | Успех | Продолжить |
| 1 | Информационное сообщение | Показать пользователю |
| 2 | Порт занят | Предложить другой порт |
| 104 | Ошибка выполнения | Показать сообщение |
| 301 | Сервер перезапущен | Обновить idconnect'ы |
| 401 | Не авторизован | Удалить token → редирект на /login |

### 4.4. Жизненный цикл сессии

```
1. Авторизация (cmd: 17) → token
2. Получение списка БД (cmd: 7) → guid + dblist
3. Открытие БД (cmd: 1) → сервер запускает БД на порту
4. Клик по БД в меню → LoadDbFromServer (cmd: 8) → таблицы
5. Создание вкладки → createIdconnect (cmd: 11) → idconnect
6. Выполнение SQL (cmd: 15) с idconnect
7. Мониторинг статуса (cmd: 16) polling
8. Закрытие вкладки → closeIdconnect (cmd: 14)
9. Закрытие браузера → localStorage очищается (beforeunload)
```

---

## 5. Детальное описание функциональных модулей

### 5.1. Авторизация (Login.vue)

**Назначение**: Аутентификация пользователя перед доступом к панели управления.

**Поток**:
1. Пользователь вводит логин и пароль
2. Нажатие "Sign In" → POST /api3 (cmd: 17)
3. При успехе → `sessionStorage.setItem('authToken', token)` → редирект на `/home`
4. При ошибке → отображение сообщения на форме
5. Горячая клавиша F2 → авто-логин `admin/admin`

**Валидация**:
- Поля не должны быть пустыми
- Кнопка "Sign In" disabled при пустых полях

**Хранение токена**: `sessionStorage('authToken')` — живет до закрытия вкладки.

### 5.2. Главная панель (Home.vue)

**Назначение**: Основной экран администрирования.

**Состояние** (централизованное в `this.state`):
```javascript
{
  queryNumber: 0,       // Счётчик запросов (защита от устаревших ответов)
  token: null,          // Токен авторизации
  active_db: null,      // Текущая выбранная БД
  active_tab: null,     // Текущая активная вкладка
  active_tab_idx: 0,    // Индекс активной вкладки
  active_tbl: null,     // Текущая таблица
  dblist: [],           // Список БД с сервера
  openedtabs: [{        // Открытые вкладки (начальная 1)
    active: true,
    name: 'Query 1',
    query: '',
    result: null,
    resulttext: '',
    status: '',
    type: 'query',
    idconnect: null,
    resultMulti: [],
    error: false,
  }],
  menudb: null,         // Имя текущей БД для отображения
  menuList2: [],        // Структура дерева меню (lvl1-lvl6)
  NBAdmin: '8.0.62',   // Версия
  version: '',          // Версия NitrosBase
  gridWidth: null,      // Ширина правой панели
  height: null,         // Высота рабочей области
  trial: null,          // Trial-режим
  guid: null,           // ID сессии (с сервера)
  dark: false           // Тёмная тема
}
```

**События** (Event Bus через `this.$on`):
- `CreateTbl` — создать таблицу
- `CreateInd` — создать индекс
- `DeleteInd` — удалить индекс
- `Select top 1000` — быстрый SELECT
- `Modify structure` — изменить структуру
- `Refresh` — обновить данные
- `Stop` / `Start` — управление БД
- `Backup` / `Restore` — бэкап/восстановление
- `Database info` — информация о БД
- `Monitoring` — открыть мониторинг

### 5.3. Боковое меню (left-menu.vue)

**Назначение**: Древовидная навигация по БД и их структуре.

**Иерархия узлов**:
```
lvl1: БД (name, port, run status, dbpath)
└── lvl2: Tables (категории, expandedY = кол-во таблиц + 1)
    └── lvl3: Имя таблицы
        ├── lvl4: Columns (expandedY = кол-во полей + 1)
        │   └── lvl5: Имя поля (с типом данных)
        └── lvl4: Indices (expandedY = кол-во индексов + 1)
            └── lvl5: Имя индекса
                └── lvl6: Имя поля индекса
```

**Функции**:
- Клик по БД (lvl1) → ToggleNode (раскрыть/свернуть)
- Клик по таблице (lvl3) → Select Top 1000
- Правый клик → контекстное меню (зависит от типа узла)
- Виртуальный скролл с jQWidgets ScrollBar (виртуализация для > 1000 элементов)
- Фильтрация по имени таблицы (ввод текста)
- Подсчёт элементов и динамический maxScroll

**Контекстное меню**:
| Тип узла | Пункты меню |
|----------|-------------|
| lvl1 (БД) | Refresh, Stop, Start, Backup, Restore, Delete, Database info |
| lvl2 (Tables) | Create (таблицу) |
| lvl3 (Таблица) | Select top 1000, Modify structure, Create table, Delete |
| lvl4 (Indices → Create) | Создать индекс |
| lvl5 (индекс или поле) | Delete |

### 5.4. Редактор SQL-запросов (query-tab-content.vue)

**Назначение**: Многофункциональный редактор SQL с панелью результатов.

**Особенности**:
- Ace Editor с подсветкой синтаксиса SQL
- Автодополнение (language_tools)
- Горячие клавиши: F5 (выполнить), Ctrl+S (сохранить)
- Ресайз панелей (горизонтальный Splitpanes: редактор/результаты)
- Поддержка выделенного текста (если выделен — выполняется только он)
- Несколько результатов (multipule-request) для batch-запросов
- Отмена запроса (cmd: 12)
- Тёмная/светлая тема для редактора

**Типы вкладок**:
- `query` — SQL-редактор с результатами
- `edit-table` — Редактирование структуры таблицы
- `edit-index` — Редактирование индекса
- `diagram` — ER-диаграмма
- `monitoring` — Мониторинг сервера

### 5.5. Редактирование структуры таблиц

**Два варианта реализации**:

#### Вариант 1: jQWidgets (edit-table-content.vue)
- FlexGrid для редактирования колонок
- ComboBox для выбора типа данных
- Поддержка drag-resize колонок
- AllowAddNew / AllowDelete строк

#### Вариант 2: Vuetify (edit-table-vuetify.vue)
- Vuetify DataTable / компоненты
- Более современный интерфейс

**Редактируемые поля колонок**:
- Name — имя колонки
- Type — тип данных (из typemap4: varchar, int, bigint, double, datetime, bit, date, varbinary, nvarchar, decimal, rowversion)
- PK — Primary Key (bool)
- FK — Foreign Key (bool)
- FK table — ссылочная таблица
- Identity — автоинкремент (bool)
- NOT NULL — nullable (bool)

**Типы данных** (из common.js typemap):
```javascript
// Формат: "тип-модификатор" → "SQL-тип"
typemap: {
  "1-0": "varchar", "1-1": "varchar(PK)", "1-2": "varchar(FK)",
  "2-0": "int", "2-1": "int(PK)", "2-2": "int(FK)",
  "3-0": "bigint", "4-0": "double", "5-0": "datetime",
  "6-0": "bit", "7-0": "date", "9-0": "varbinary",
  "10-0": "nvarchar", "11-0": "rowversion", "12-0": "decimal"
}
```

### 5.6. ER-диаграммы (diagram.vue)

**Назначение**: Визуализация связей между таблицами.

**Технологии**: Sigma.js + Graphology (ForceAtlas2 layout)

**Режимы**:
- graph1, graph2, graph3 — предустановленные представления
- All — все таблицы
- Кнопка "Diagram" — построить

**Функции**:
- Рендеринг графа с нодами (таблицы) и рёбрами (связи)
- ForceAtlas2 для автоматического расположения
- Интерактивное перемещение нод
- Зум и панорамирование

### 5.7. Мониторинг (monitor.vue)

**Назначение**: Отображение состояния сервера и БД (ApexCharts).

**Функции**:
- Графики нагрузки
- Статистика запросов
- Состояние соединений

### 5.8. Глобальный поиск (search.vue)

**Назначение**: Поиск по всем БД, таблицам, полям и индексам.

**Поток**: Поле поиска → фильтрация структуры menuList2 → отображение результатов.

### 5.9. Управление БД

| Функция | Команда API | Диалог |
|---------|-------------|--------|
| Создать БД | cmd: 3 | create-database (name, port, path) |
| Открыть БД | cmd: 1 | open-database (name, port, path) |
| Закрыть БД | cmd: 4 | Подтверждение |
| Остановить БД | cmd: 4 | Подтверждение (trial: предупреждение) |
| Запустить БД | cmd: 1 | — |
| Удалить БД | cmd: 4 (close) + delete | Подтверждение |
| Бэкап БД | cmd: 5 | backup-database (path) |
| Восстановить БД | cmd: 6 | restore-database (path) |
| Информация о БД | cmd: ? | db-info |
| Контакты | cmd: ? | contacts |

### 5.10. Обработка ошибок

**Глобальная обработка**:
- `err === 301` — "Administrative server restarted" → обновление idconnect'ов
- `err === 401` — удаление token → редирект на `/login`
- `Network Error` — "The connection is lost..."
- Любая другая ошибка — `ShowAlert(error.message)`

**ShowAlert** — глобальный метод через vue-confirm-dialog:
```javascript
this.$confirm({
  message: msg,
  button: { yes: "Ok" }
});
```

---

## 6. Хранение состояния

### 6.1. Хранилища

| Хранилище | Данные | Время жизни |
|-----------|--------|-------------|
| `sessionStorage` | `authToken` | До закрытия вкладки |
| `localStorage` | Активные вкладки, `active` | Постоянно |
| `window.hostname` | `{ hasGuid, baseUrl, idconnect, loading }` | До перезагрузки |

### 6.2. Сохранение состояния при перезагрузке

При загрузке Home.vue:
1. Читает `localStorage` (все ключи кроме `active`, `authToken`)
2. Восстанавливает открытые вкладки
3. Восстанавливает активную вкладку
4. Загружает список БД с сервера
5. Для каждой восстановленной вкладки создаёт `idconnect`

При закрытии браузера:
- `beforeunload` → очистка `localStorage`

---

## 7. Сборка и деплой

### 7.1. Команды

```bash
npm install                 # Установка зависимостей
npm run serve               # Dev-сервер (localhost:8080)
npm run build               # Production сборка
```

### 7.2. Конфигурация сборки (vue.config.js)

```javascript
module.exports = {
  transpileDependencies: [/.*/],   // Транспиляция всех зависимостей
  css: {
    loaderOptions: {
      postcss: { postcssOptions: { config: true } }
    }
  }
}
```

### 7.3. Post-обработка (fix-html.js)

После `npm run build`:
- Удаляет `type="module"` из скриптов
- Удаляет атрибуты `nomodule`
- **Цель**: совместимость с legacy Edge

### 7.4. Babel (babel.config.js)

```javascript
module.exports = {
  presets: [['@vue/cli-plugin-babel/preset', {
    useBuiltIns: 'entry',
    corejs: { version: 3, proposals: true },
    targets: { firefox: '52' }
  }]],
  plugins: [
    '@babel/plugin-proposal-optional-chaining',
    '@babel/plugin-proposal-nullish-coalescing-operator'
  ]
}
```

---

## 8. Требования к UI/UX

### 8.1. Темы оформления
- **Светлая тема** (по умолчанию): белый фон, тёмный текст
- **Тёмная тема**: тёмный фон (#141414), светлый текст
- Переключение через меню Help → Dark

### 8.2. Раскладка
```
┌──────────────────────────────────────────────────┐
│  System Bar (меню)                [Run][+][...]  │
├───────────┬──────────────────────────────────────┤
│           │  [Вкладка 1] [Вкладка 2] [+]         │
│ LeftMenu  ├──────────────────────────────────────┤
│ (дерево)  │  ┌──────────────────────────────────┐│
│           │  │  Ace Editor (SQL)                 ││
│           │  │                                  ││
│           │  ├──────────────────────────────────┤│
│           │  │  Результаты (таблица/grid)       ││
│           │  │                                  ││
│           │  └──────────────────────────────────┘│
│           ├──────────────────────────────────────┤
│           │  Status Bar                          │
└───────────┴──────────────────────────────────────┘
```

### 8.3. Поддерживаемые разрешения
- Адаптивная вёрстка через Splitpanes
- Минимальная ширина: 800px
- Левая панель: 13% (ресайз от 5%)
- Правая панель: 87%

### 8.4. Скорость и производительность
- Виртуальный скролл для дерева меню (> 1000 элементов)
- jQWidgets ScrollBar для кастомного скролла
- Дебаунс фильтрации
- Виртуальный список для таблиц с большим количеством строк

### 8.5. Поддерживаемые браузеры
- Chrome (latest)
- Firefox 52+
- Edge (legacy и современный)
- Safari (latest)

---

## 9. Типы вкладок

| Тип | Компонент | Описание |
|-----|-----------|----------|
| `query` | query-tab-content | SQL редактор + результаты |
| `edit-table` | edit-table-vuetify | Редактирование структуры таблицы |
| `edit-index` | edit-index-vuetify | Редактирование индекса |
| `diagram` | diagram | ER-диаграмма |
| `monitoring` | monitor | Мониторинг сервера |

---

## 10. Структура данных (модели)

### 10.1. Database (БД)
```javascript
{
  dbname: string,       // Имя БД
  port: number,         // TCP порт
  dbpath: string,       // Путь к файлам БД
  run: boolean,         // Статус запуска
  expanded: boolean,    // Состояние в дереве
  loaded: boolean,      // Загружены ли таблицы
  data: [Table],        // Массив таблиц
  indexes: [Index],     // Массив индексов
  version: string,      // Версия БД
  type: 'lvl1'
}
```

### 10.2. Table (Таблица)
```javascript
{
  tablename: string,    // Имя таблицы
  type: string,         // Тип (table, view, edge, etc.)
  fields: [Field],      // Массив полей
  owner: string,        // Владелец схемы
  tablename_full: string // Полное имя (схема.таблица)
}
```

### 10.3. Field (Поле/Колонка)
```javascript
{
  name: string,         // Имя поля
  type: string,         // Тип данных (из typemap)
  pk: boolean,          // Primary Key
  fk: boolean,          // Foreign Key
  nullable: boolean,    // Разрешён NULL
  Identity: boolean,    // Автоинкремент
  linktable: string,    // FK ссылочная таблица
  precision: number,    // Точность (для decimal)
  scale: number         // Масштаб (для decimal)
}
```

### 10.4. Index (Индекс)
```javascript
{
  name: string,         // Имя индекса
  table: string,        // Таблица
  fields: [string],     // Поля индекса
  primaryKey: boolean,  // PK индекс
  unique: boolean       // Уникальный
}
```

### 10.5. Tab (Вкладка)
```javascript
{
  name: string,         // Имя вкладки
  active: boolean,      // Активна ли
  type: string,         // 'query' | 'edit-table' | 'edit-index' | 'diagram' | 'monitoring'
  query: string,        // Текст SQL-запроса
  result: number|null,  // Количество строк результата
  resulttext: string,   // Текстовый результат
  resultMulti: [],      // Множественные результаты
  status: string,       // Статус выполнения
  idconnect: number,    // ID соединения (cmd:11)
  error: []|false,      // Ошибки выполнения
  editor: object,       // Ссылка на Ace Editor
  db: Database,         // Привязанная БД
  table: Table|null     // Привязанная таблица
}
```

---

## 11. Команды сервера (полный список)

| № | Название в коде | Описание | Параметры запроса | Формат ответа |
|---|-----------------|----------|-------------------|---------------|
| 1 | `OpenDatabase` | Открыть/запустить БД | `{cmd:1, port, dbname, dbpath, guid}` | `{err, run, msg}` |
| 3 | `CreateDatabase` | Создать БД | `{cmd:3, port, dbname, dbpath, guid}` | `{err, msg}` |
| 4 | `StopDb`/`CloseDb` | Остановить/закрыть БД | `{cmd:4, port, dbname, dbpath, guid}` | `{err, msg}` |
| 5 | `BackupDb` | Бэкап БД | `{cmd:5, port, dbname, dbpath, backuppath, guid}` | `{err, msg}` |
| 6 | `RestoreDb` | Восстановить БД | `{cmd:6, port, dbname, dbpath, backuppath, guid}` | `{err, msg}` |
| 7 | `LoadDBListFromServer` | Получить список БД | `{cmd:7, guid, token}` | `{err, list: [{dbname, port, dbpath, run}], guid, trial}` |
| 8 | `LoadDbFromServer` | Загрузить таблицы БД | `{cmd:8, port, sql, idconnect, guid, token}` | `{err, data: [{tablename, type, fields, owner}], indexes}` |
| 11 | `createIdconnect` | Создать соединение | `{cmd:11, guid, token}` | `{err, idconnect: number}` |
| 12 | `cancelRequest` | Отменить запрос | `{cmd:12, idconnect, guid, token, queryNumber}` | `{err, msg}` |
| 14 | `closeIdconnect` | Закрыть соединение | `{cmd:14, nums: [idconnect], guid, token}` | `{err, msg}` |
| 15 | `ExecSQL` | Выполнить SQL | `{cmd:15, port, sql, idconnect, guid, token, queryNumber}` | `[{err, msg, data: [...], rowscount, rowsaffected, ready: 0/1, queryNumber}]` |
| 16 | `CheckStatus` | Проверить статус запроса | `{cmd:16, idconnect, guid, token, queryNumber}` | `[{ready: 0/1, data, rowscount, ...}]` |
| 17 | `Login` | Авторизация | `{cmd:17, login, password}` | `{err, token, msg}` |

---

## 12. Известные проблемы и рекомендации по улучшению

### 12.1. Критические
1. **Асинхронный idconnect**: `createIdconnect` не возвращает Promise — `tab.idconnect` присваивается в колбэке. Код, следующий за вызовом, может выполниться до получения idconnect. **Решение**: сделать async/await.

2. **setInterval для ожидания idconnect**: В `EditTable()` используется polling (setInterval 10ms) для ожидания появления idconnect. **Решение**: использовать Promise.

3. **cmd:4 для двух целей**: Команда 4 используется и для остановки (`StopDb`), и для закрытия БД (`CloseDb`). **Решение**: разделить на две отдельные команды или использовать флаг.

### 12.2. Средние
4. **Размер компонентов**: `Home.vue` (3116 строк), `left-menu.vue` (1538 строк) — нарушение принципа единственной ответственности. **Решение**: разбить на более мелкие компоненты.

5. **Дублирование кода**: `common copy.js`, `left-menu copy.vue`, `App2.vue` — копии файлов. **Решение**: удалить дубликаты.

6. **Глобальные переменные**: `window.hostname` — состояние в глобальной области видимости. **Решение**: Vuex или provide/inject.

7. **Отсутствие единой обработки 401**: Проверка err===401 разбросана по всему коду. **Решение**: глобальный interceptor в axios.

### 12.3. Низкие
8. **Опознования**: `sginner.js` (spinner → sginner). **Решение**: переименовать.

9. **Закомментированный код**: Много строк с `//` — затрудняет чтение. **Решение**: удалить.

10. **PostCSS config**: Использует устаревший синтаксис. **Решение**: обновить.

11. **Лишняя запятая в launch.json** (строка 19). **Решение**: исправить JSON.

### 12.4. Архитектурные рекомендации
12. **Переход на Vue 3 + Composition API** — улучшит читаемость и поддержку.
13. **Vuex/Pinia для состояния** — вместо передачи `state` через props.
14. **TypeScript** — для типизации моделей данных.
15. **Unit-тесты** — особенно для API-методов в common.js.
16. **WebSocket вместо polling** (cmd:16) — для реального времени.
17. **Vite вместо Vue CLI** — для более быстрой сборки.
18. **Удаление jQWidgets** — переход полностью на Vuetify (уже начат, есть edit-table-vuetify).

---

## 13. Требования к серверной части

Серверная часть не входит в проект, но должна предоставлять:

### 13.1. API-эндпоинт
```
POST /api3 — JSON API
```

### 13.2. Функции сервера
- Управление процессами БД (запуск/остановка на указанном порту)
- Выполнение SQL-запросов (одно- и много- statement)
- Асинхронные запросы с опросом статуса (ready: 0/1)
- Аутентификация с выдачей token
- Управление сессиями (guid + idconnect)
- Бэкап/восстановление БД
- Мониторинг состояния
- Обработка ошибок с кодами (err)

### 13.3. Требования к безопасности
- Защита от CSRF
- Ограничение длины запросов
- Таймауты на выполнение SQL
- Изоляция сессий через idconnect
- Возможность отмены запроса (cmd: 12)

---

## 14. Сценарии использования

### 14.1. Основной сценарий: работа с БД

1. Пользователь открывает приложение → редирект на `/login`
2. Вводит логин/пароль → попадает на `/home`
3. Приложение загружает список доступных БД (cmd: 7)
4. Пользователь кликает на БД в левом меню → таблицы загружаются (cmd: 8)
5. Пользователь открывает новую вкладку → создаётся idconnect (cmd: 11)
6. Пишет SQL → нажимает Run (F5) → запрос выполняется (cmd: 15)
7. Результат отображается в нижней панели
8. Если запрос долгий — polling статуса (cmd: 16)
9. Пользователь закрывает вкладку → idconnect закрывается (cmd: 14)

### 14.2. Редактирование структуры таблицы

1. Правый клик на таблице → "Modify structure"
2. Открывается вкладка типа `edit-table`
3. Пользователь изменяет колонки (добавляет, удаляет, меняет типы)
4. Нажимает "Save" → ALTER TABLE выполняется на сервере

### 14.3. Восстановление после перезапуска сервера

1. Сервер перезапущен (err: 301 при любом запросе)
2. `updateIdconnects()` вызывается автоматически
3. Все существующие idconnect'ы пересоздаются (cmd: 11)
4. Пользователь получает уведомление

---

## 15. Глоссарий

| Термин | Описание |
|--------|----------|
| **idconnect** | Уникальный идентификатор соединения с сервером для вкладки. Создаётся cmd:11, закрывается cmd:14 |
| **guid** | Глобальный ID сессии, возвращается при первом запросе списка БД (cmd:7) |
| **token** | Токен авторизации, полученный при входе (cmd:17) |
| **queryNumber** | Счётчик запросов для защиты от устаревших/перекрёстных ответов |
| **lvl1-lvl6** | Уровни вложенности в дереве меню (см. иерархию узлов) |
| **NitrosBase** | СУБД, для которой предназначен WebAdmin |
| **NBAdmin** | Название проекта (версия) |
| **Sigma.js** | Библиотека для рендеринга графов (ER-диаграммы) |
| **Ace Editor** | Редактор кода с подсветкой синтаксиса (SQL) |
| **iQWidgets** (орфография) | jQWidgets — библиотека jQuery-виджетов (FlexGrid, ScrollBar) |
| **ForceAtlas2** | Алгоритм компоновки графов для ER-диаграмм |
