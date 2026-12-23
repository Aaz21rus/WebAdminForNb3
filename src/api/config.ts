/**
 * Единая конфигурация NitrosBase API: номера команд и эндпоинты.
 *
 * При смене версии протокола меняйте значения ТОЛЬКО здесь:
 *  - номера команд (CMD)
 *  - адреса эндпоинтов (API_ENDPOINT, SQL_ENDPOINT, ...)
 *
 * Таблица команд (старый номер → новый в скобках):
 *   OPEN 1→32, CREATE 3→34, CLOSE 4→35, BACKUP 5→36, RESTORE 6→37,
 *   GETDBLIST 7→65, GETDBSCHEMA 8→64, DELETE 10→38, GET_IDCONNECT 11→66,
 *   CLOSECONNECTION 14→67, EXEC_SQL 15→96, CHECK_STATUS 16→97.
 *   LOGIN 17 убран — авторизация идёт на /auth/login (без cmd).
 */

/** Номера команд NitrosBase API */
export const CMD = {
  NONE: 0,
  /** Открыть/запустить БД (одна команда для OPEN_DB и START_DB) */
  OPEN: 32,
  OPENNEW: 2,
  /** Создать БД */
  CREATE: 34,
  /** Остановить/закрыть БД */
  CLOSE: 35,
  /** Бэкап БД */
  BACKUP: 36,
  /** Восстановить БД */
  RESTORE: 37,
  /** Получить список БД */
  GETDBLIST: 65,
  /** Получить схему БД (таблицы/индексы) */
  GETDBSCHEMA: 64,
  /** Удалить БД */
  DELETE: 38,
  /** Создать соединение (idconnect) */
  GET_IDCONNECT: 66,
  /** Закрыть соединение */
  CLOSECONNECTION: 67,
  /** Выполнить SQL-запрос (на /sqlapi) */
  EXEC_SQL: 96,
  /** Проверить статус запроса (на /sqlapi) */
  CHECK_STATUS: 97,
} as const

/**
 * Базовый URL API.
 *
 * В production приоритет у runtime-конфига `window.__WEBADMIN_CONFIG__`
 * (файл `config.js` рядом с index.html): один dist можно ставить в корень
 * и в любой подкаталог, меняя только config.js.
 *
 * В development используется `.env.development` (`VITE_API_BASE_URL`),
 * чтобы runtime-конфиг не перекрывал адрес локального API.
 */
const runtimeApiBase =
  import.meta.env.PROD && typeof window !== 'undefined'
    ? window.__WEBADMIN_CONFIG__?.apiBaseUrl
    : undefined

function normalizeApiBase(value: unknown): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  return trimmed ? trimmed.replace(/\/+$/, '') : ''
}

export const API_BASE_URL = normalizeApiBase(
  typeof runtimeApiBase === 'string' ? runtimeApiBase : import.meta.env.VITE_API_BASE_URL,
)

/** Собрать URL API с учётом базового пути (в т.ч. подкаталога). */
export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${API_BASE_URL}${normalizedPath}`
}

/** Эндпоинт админ-команд (OPEN..CLOSECONNECTION) */
export const API_ENDPOINT = '/jsonapi'

/** Эндпоинт авторизации (POST без cmd: { login, password }) */
export const AUTH_ENDPOINT = '/auth/login'

/** Эндпоинт SQL-запросов (EXEC_SQL, CHECK_STATUS) */
export const SQL_ENDPOINT = '/sqlapi'

/** Эндпоинт данных грида: /apidata/result{idconnect}_{idx} */
export const DATA_ENDPOINT = '/apidata/result'
