import { ref } from 'vue'
import axios from 'axios'
import type { LoginResponse, DBListResponse, TablesResponse, IdConnectResponse, CreateDbResponse, BackupResponse, RestoreResponse } from '@/types'
import { useAppStore } from '@/stores/app'
import { getStoredToken } from '@/utils/appStorage'
import {
  API_BASE_URL,
  CMD,
  API_ENDPOINT,
  SQL_ENDPOINT,
  AUTH_ENDPOINT,
} from '@/api/config'

/** Счётчик активных запросов к API (для индикатора загрузки) */
export const pendingRequests = ref(0)

/** Создаём axios instance с учётом runtime-конфига API */
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
})

/** POST на админ-эндпоинт /jsonapi с номером команды */
function apiPost<T = any>(cmd: number, data: Record<string, any>): Promise<{ data: T }> {
  return apiClient.post(API_ENDPOINT, { cmd, ...data })
}

/** POST на SQL-эндпоинт /sqlapi с номером команды */
function sqlPost<T = any>(cmd: number, data: Record<string, any>): Promise<{ data: T }> {
  return apiClient.post(SQL_ENDPOINT, { cmd, ...data })
}

/** Увеличиваем счётчик перед каждым запросом */
apiClient.interceptors.request.use((config) => {
  // Bearer-токен: единая точка, чтобы его получали и /jsonapi, и /sqlapi,
  // и /apidata. Для логина/первичной настройки заголовок не нужен.
  const url = config.url || ''
  if (!url.startsWith(AUTH_ENDPOINT) && !url.startsWith('/auth/setup')) {
    const token = getStoredToken()
    if (token)
      config.headers.Authorization = `Bearer ${token}`
  }

  // Не считаем авторизацию
  const data = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
  if (data && data.cmd === 17) {
    return config
  }
  pendingRequests.value++
  return config
})

/**
 * Глобальный interceptor
 * err=401 → logout()
 */
apiClient.interceptors.response.use(
  (response) => {
    const data = response.data
    if (data?.err === 401) {
      const store = useAppStore()
      store.handleUnauthorized()
    } else if (data?.err && data.msg) {
      const store = useAppStore()
      store.showError(data.msg)
    }
    // Уменьшаем счётчик (кроме авторизации)
    const rawData = response.config.data
    const reqData = (typeof rawData === 'string' ? JSON.parse(rawData || '{}') : rawData) || {}
    if (reqData.cmd !== 17) {
      pendingRequests.value--
    }
    return response
  },
  (error) => {
    // Игнорируем ошибки cmd 14 (closeIdconnect — сервер не отвечает)
    let isCmd14 = false
    try {
      const rawData = error.config?.data
      const reqData = (typeof rawData === 'string' ? JSON.parse(rawData || '{}') : rawData) || {}
      isCmd14 = reqData.cmd === 14
      if (reqData.cmd !== 17) {
        pendingRequests.value--
      }
    } catch {}
    // Сервер отдаёт 401/403 ещё и HTTP-статусом (middleware).
    if (error.response?.status === 401) {
      const store = useAppStore()
      store.handleUnauthorized()
      return Promise.reject(error)
    }
    if (!isCmd14) {
      const store = useAppStore()
      if (error.message === 'Network Error') {
        store.showError('The connection is lost. Try running the query again or contact your administrator.')
      } else if (error.response?.data?.msg) {
        store.showError(error.response.data.msg)
      } else if (error.message) {
        store.showError(error.message)
      }
    }
    return Promise.reject(error)
  },
)

/** Авторизация (/auth/login) */
export async function login(login: string, password: string): Promise<LoginResponse> {
  const { data } = await apiClient.post(AUTH_ENDPOINT, { login, password })
  return data
}

/** Текущий пользователь (/auth/me) */
export async function me(): Promise<any> {
  const { data } = await apiClient.get('/auth/me')
  return data
}

/** Выход (/auth/logout) */
export async function logout(): Promise<any> {
  const { data } = await apiClient.post('/auth/logout', {})
  return data
}

/** Список БД cmd:65 (GETDBLIST) */
export async function loadDBList(token: string): Promise<DBListResponse> {
  const { data } = await apiPost<DBListResponse>(CMD.GETDBLIST, { token })
  return data
}

/** Загрузить схему БД cmd:64 (GETDBSCHEMA) */
export async function loadTables(
  port: number,
  guid: string,
  token: string,
): Promise<TablesResponse> {
  const { data } = await sqlPost<TablesResponse>(CMD.GETDBSCHEMA, { guid, port, sql: '', token })
  return data
}

/** Создать idconnect cmd:66 (GET_IDCONNECT) */
export async function createIdconnect(guid: string, token: string): Promise<IdConnectResponse> {
  const { data } = await apiPost<IdConnectResponse>(CMD.GET_IDCONNECT, { guid, token })
  return data
}

/** Выполнить SQL cmd:96 (EXEC_SQL, /sqlapi) */
export async function executeSQL(
  port: number, sql: string, idconnect: number, guid: string, token: string, queryNumber: number,
): Promise<any> {
  const { data } = await sqlPost(CMD.EXEC_SQL, { port, sql, idconnect, guid, token, queryNumber })
  return data
}

/** Проверить статус запроса cmd:97 (CHECK_STATUS, /sqlapi) */
export async function checkStatus(
  idconnect: number, guid: string, token: string, queryNumber: number,
): Promise<any> {
  const { data } = await sqlPost(CMD.CHECK_STATUS, { idconnect, guid, token, queryNumber })
  return data
}

/** Отменить запрос cmd:12 (TODO: уточнить номер) */
export async function cancelRequest(
  idconnect: number, guid: string, token: string, queryNumber: number,
): Promise<any> {
  // TODO: уточнить новый номер команды отмены запроса (12 -> ?)
  const { data } = await apiPost(CMD.NONE, { idconnect, guid, token, queryNumber })
  return data
}

/** Остановить БД cmd:35 (CLOSE) */
export async function stopDb(port: number, dbname: string, dbpath: string, guid: string): Promise<any> {
  const { data } = await apiPost(CMD.CLOSE, { port, dbname, dbpath, guid })
  return data
}

/** Запустить БД cmd:32 (OPEN) */
export async function startDb(port: number, dbname: string, dbpath: string, guid: string): Promise<any> {
  const { data } = await apiPost(CMD.OPEN, { port, dbname, dbpath, guid })
  return data
}

/** Удалить БД cmd:38 (DELETE) */
export async function deleteDb(port: number, dbname: string, dbpath: string, guid: string, token: string): Promise<any> {
  const { data } = await apiPost(CMD.DELETE, { port, dbname, dbpath, guid, token })
  return data
}
/** Создать БД cmd:34 (CREATE) */
export async function createDb(
  port: number,
  dbname: string,
  dbpath: string,
  guid: string,
): Promise<CreateDbResponse> {
  const { data } = await apiPost<CreateDbResponse>(CMD.CREATE, { port, dbname, dbpath, guid })
  return data
}

/** Бэкап БД cmd:36 (BACKUP) */
export async function backupDb(
  port: number,
  dbname: string,
  dbpath: string,
  backuppath: string,
  guid: string,
): Promise<BackupResponse> {
  const { data } = await apiPost<BackupResponse>(CMD.BACKUP, { port, dbname, dbpath, backuppath, guid })
  return data
}

/** Восстановление БД cmd:37 (RESTORE) */
export async function restoreDb(
  port: number,
  dbname: string,
  dbpath: string,
  backuppath: string,
  guid: string,
): Promise<RestoreResponse> {
  const { data } = await apiPost<RestoreResponse>(CMD.RESTORE, { port, dbname, dbpath, backuppath, guid })
  return data
}

export async function closeIdconnect(
  nums: number[],
  guid: string,
  token: string,
): Promise<{ err?: number }> {
  const { data } = await apiPost(CMD.CLOSECONNECTION, { nums, guid, token })
  return data
}

export default apiClient
