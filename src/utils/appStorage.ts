/**
 * Безопасная работа с sessionStorage WebAdmin.
 *
 * Правила:
 *  - все ключи имеют префикс приложения и версию, чтобы не пересекаться
 *    с другими приложениями на том же origin;
 *  - доступ к storage обёрнут в try/catch: если storage запрещён браузером,
 *    приложение продолжает работать с in-memory fallback;
 *  - данные вкладок проходят валидацию; результаты запросов (resultMulti)
 *    в storage не сохраняются;
 *  - чужие ключи не перебираются и не удаляются.
 */

const APP_PREFIX = 'webadmin'
const KEY_VERSION = 'v1'
const SCHEMA_VERSION = 1
const MAX_PERSISTED_TABS = 100
/** Ограничение на размер JSON в символах (примерно 2–4 МБ в UTF-16). */
const MAX_SERIALIZED_CHARS = 2_000_000

export const STORAGE_KEYS = {
  token: `${APP_PREFIX}:${KEY_VERSION}:token`,
  tabs: `${APP_PREFIX}:${KEY_VERSION}:tabs`,
} as const

/**
 * Старый ключ вкладок. Он специфичен для WebAdmin, поэтому его можно
 * безопасно прочитать и удалить после успешной миграции.
 * Старый общий ключ `authToken` намеренно не читается и не удаляется:
 * он мог использоваться другим приложением на том же origin.
 */
const LEGACY_STORAGE_KEYS = {
  tabs: 'webadmin_tabs',
} as const

export interface PersistedTabDb {
  port: number
  dbname: string
  dbpath: string
}

export interface PersistedTab {
  id: number
  name: string
  type: 'query'
  query: string
  error: string
  status: string
  db?: PersistedTabDb
  table?: string | null
}

export interface PersistedTabsState {
  version: typeof SCHEMA_VERSION
  tabs: PersistedTab[]
  activeTabId: number
  maxId: number
}

const memory = new Map<string, string>()
let storageRef: Storage | null | undefined

/**
 * Получить sessionStorage или null, если браузер его запрещает.
 * Результат кэшируется: повторные обращения к сломанному storage
 * не должны каждый раз выбрасывать исключение.
 */
function getStorage(): Storage | null {
  if (storageRef !== undefined) return storageRef
  try {
    storageRef = typeof window !== 'undefined' ? window.sessionStorage : null
  } catch {
    storageRef = null
  }
  return storageRef
}

function readRaw(key: string): string | null {
  // Память — источник истины для текущей страницы. Это важно, если storage
  // доступен для чтения, но запись завершилась ошибкой (например, quota).
  if (memory.has(key)) return memory.get(key) ?? null

  const storage = getStorage()
  if (!storage) return null
  try {
    const value = storage.getItem(key)
    if (value !== null) memory.set(key, value)
    return value
  } catch {
    return null
  }
}

function writeRaw(key: string, value: string): boolean {
  memory.set(key, value)
  const storage = getStorage()
  if (!storage) return false
  try {
    storage.setItem(key, value)
    return true
  } catch (error) {
    console.warn(`[storage] failed to write "${key}"`, error)
    return false
  }
}

function removeRaw(key: string): void {
  memory.delete(key)
  const storage = getStorage()
  if (!storage) return
  try {
    storage.removeItem(key)
  } catch (error) {
    console.warn(`[storage] failed to remove "${key}"`, error)
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && Number.isFinite(value)
    ? value
    : null
}

function normalizeDb(value: unknown): PersistedTabDb | undefined {
  if (!isRecord(value)) return undefined
  const port = asInt(value.port)
  if (port === null || port < 0) return undefined
  return {
    port,
    dbname: asString(value.dbname),
    dbpath: asString(value.dbpath),
  }
}

function normalizeTab(value: unknown, index: number): PersistedTab | null {
  if (!isRecord(value)) return null
  const id = asInt(value.id)
  if (id === null || id < 0) return null

  // Старые edit-table/edit-index вкладки не восстанавливаются.
  if (value.type !== undefined && value.type !== 'query') return null

  const name = asString(value.name).trim()
  return {
    id,
    name: name || `Query ${index + 1}`,
    type: 'query',
    query: asString(value.query),
    error: asString(value.error),
    status: asString(value.status),
    db: normalizeDb(value.db),
    table: typeof value.table === 'string' ? value.table : null,
  }
}

function normalizeTabs(value: unknown): PersistedTab[] {
  if (!Array.isArray(value)) return []

  const tabs: PersistedTab[] = []
  const usedIds = new Set<number>()

  for (const [index, item] of value.entries()) {
    if (tabs.length >= MAX_PERSISTED_TABS) break
    const tab = normalizeTab(item, index)
    if (!tab || usedIds.has(tab.id)) continue
    usedIds.add(tab.id)
    tabs.push(tab)
  }

  return tabs
}

function parseTabsState(raw: string): PersistedTabsState | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    console.warn('[storage] invalid tabs JSON, ignoring', error)
    return null
  }

  if (!isRecord(parsed)) return null
  if (parsed.version !== undefined && parsed.version !== SCHEMA_VERSION) return null

  const tabs = normalizeTabs(parsed.tabs)
  if (tabs.length === 0) return null

  const maxTabId = tabs.reduce((max, tab) => Math.max(max, tab.id), 0)
  const storedMaxId = asInt(parsed.maxId) ?? 0
  const activeTabId = asInt(parsed.activeTabId)
  const activeExists = activeTabId !== null && tabs.some((tab) => tab.id === activeTabId)

  return {
    version: SCHEMA_VERSION,
    tabs,
    activeTabId: activeExists ? activeTabId : tabs[0]!.id,
    // maxId — это следующий свободный id, а не последний занятый.
    maxId: Math.max(storedMaxId, maxTabId + 1),
  }
}

function buildTabsState(state: PersistedTabsState): PersistedTabsState | null {
  const tabs = normalizeTabs(state.tabs)
  if (tabs.length === 0) return null

  const maxTabId = tabs.reduce((max, tab) => Math.max(max, tab.id), 0)
  const activeExists = tabs.some((tab) => tab.id === state.activeTabId)
  const storedMaxId = asInt(state.maxId) ?? 0

  return {
    version: SCHEMA_VERSION,
    tabs,
    activeTabId: activeExists ? state.activeTabId : tabs[0]!.id,
    maxId: Math.max(storedMaxId, maxTabId + 1),
  }
}

/** Прочитать токен из namespaced-ключа. Старый `authToken` не используется. */
export function getStoredToken(): string | null {
  const value = readRaw(STORAGE_KEYS.token)
  return value && value.trim() ? value : null
}

/** Сохранить токен. Возвращает false, если storage недоступен/переполнен. */
export function setStoredToken(token: string): boolean {
  if (!token.trim()) {
    clearStoredToken()
    return false
  }
  return writeRaw(STORAGE_KEYS.token, token)
}

export function clearStoredToken(): void {
  removeRaw(STORAGE_KEYS.token)
}

/** Сохранить состояние query-вкладок без результатов запросов. */
export function savePersistedTabs(state: PersistedTabsState): boolean {
  const normalized = buildTabsState(state)
  if (!normalized) {
    removeRaw(STORAGE_KEYS.tabs)
    return true
  }

  let raw: string
  try {
    raw = JSON.stringify(normalized)
  } catch (error) {
    console.warn('[storage] failed to serialize tabs', error)
    return false
  }

  if (raw.length > MAX_SERIALIZED_CHARS) {
    console.warn('[storage] tabs payload is too large, persistence skipped')
    return false
  }

  return writeRaw(STORAGE_KEYS.tabs, raw)
}

/**
 * Загрузить состояние вкладок.
 *
 * Сначала читается актуальный ключ, затем — legacy-ключ `webadmin_tabs`.
 * Повреждённый актуальный ключ удаляется, чтобы не ломать восстановление
 * при каждой загрузке. Legacy-ключ удаляется только после успешной миграции
 * или если он тоже оказался невалидным.
 */
export function loadPersistedTabs(): PersistedTabsState | null {
  const currentRaw = readRaw(STORAGE_KEYS.tabs)
  if (currentRaw) {
    const current = parseTabsState(currentRaw)
    if (current) {
      removeRaw(LEGACY_STORAGE_KEYS.tabs)
      return current
    }
    removeRaw(STORAGE_KEYS.tabs)
  }

  const legacyRaw = readRaw(LEGACY_STORAGE_KEYS.tabs)
  if (!legacyRaw) return null

  const legacy = parseTabsState(legacyRaw)
  if (legacy) {
    writeRaw(STORAGE_KEYS.tabs, JSON.stringify(legacy))
    removeRaw(LEGACY_STORAGE_KEYS.tabs)
    return legacy
  }

  removeRaw(LEGACY_STORAGE_KEYS.tabs)
  return null
}

export function clearPersistedTabs(): void {
  removeRaw(STORAGE_KEYS.tabs)
  removeRaw(LEGACY_STORAGE_KEYS.tabs)
}
