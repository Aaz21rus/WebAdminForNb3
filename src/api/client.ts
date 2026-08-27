import { ref } from 'vue'
import axios from 'axios'
import type { LoginResponse, DBListResponse, TablesResponse, IdConnectResponse, CreateDbResponse, BackupResponse, RestoreResponse } from '@/types'
import { useAppStore } from '@/stores/app'

/** Базовый URL API (из .env.development / .env.production через Vite) */
export const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''

/** Счётчик активных запросов к API (для индикатора загрузки) */
export const pendingRequests = ref(0)

/** Создаём axios instance */
const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
})

/** Увеличиваем счётчик перед каждым запросом */
apiClient.interceptors.request.use((config) => {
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

/** Авторизация cmd:17 */
export async function login(login: string, password: string): Promise<LoginResponse> {
  const { data } = await apiClient.post('/api3', { cmd: 17, login, password })
  return data
}

/** Список БД cmd:7 */
export async function loadDBList(token: string): Promise<DBListResponse> {
  const { data } = await apiClient.post('/api3', { cmd: 7, token })
  return data
}

/** Загрузить схему БД cmd:8 */
export async function loadTables(
  port: number,
  guid: string,
  token: string,
): Promise<TablesResponse> {
  const { data } = await apiClient.post('/api3', { cmd: 8, guid, port, sql: '', token })
  return data
}

/** Создать idconnect cmd:11 */
export async function createIdconnect(guid: string, token: string): Promise<IdConnectResponse> {
  const { data } = await apiClient.post('/api3', { cmd: 11, guid, token })
  return data
}

/** Выполнить SQL cmd:15 */
export async function executeSQL(
  port: number, sql: string, idconnect: number, guid: string, token: string, queryNumber: number,
): Promise<any> {
  const { data } = await apiClient.post('/api3', { cmd: 15, port, sql, idconnect, guid, token, queryNumber })
  return data
}

/** Проверить статус запроса cmd:16 */
export async function checkStatus(
  idconnect: number, guid: string, token: string, queryNumber: number,
): Promise<any> {
  const { data } = await apiClient.post('/api3', { cmd: 16, idconnect, guid, token, queryNumber })
  return data
}

/** Отменить запрос cmd:12 */
export async function cancelRequest(
  idconnect: number, guid: string, token: string, queryNumber: number,
): Promise<any> {
  const { data } = await apiClient.post('/api3', { cmd: 12, idconnect, guid, token, queryNumber })
  return data
}

/** Остановить БД cmd:4 */
export async function stopDb(port: number, dbname: string, dbpath: string, guid: string): Promise<any> {
  const { data } = await apiClient.post('/api3', { cmd: 4, port, dbname, dbpath, guid })
  return data
}

/** Запустить БД cmd:1 */
export async function startDb(port: number, dbname: string, dbpath: string, guid: string): Promise<any> {
  const { data } = await apiClient.post('/api3', { cmd: 1, port, dbname, dbpath, guid })
  return data
}

/** Удалить БД cmd:10 */
export async function deleteDb(port: number, dbname: string, dbpath: string, guid: string, token: string): Promise<any> {
  const { data } = await apiClient.post('/api3', { cmd: 10, port, dbname, dbpath, guid, token })
  return data
}
/** Создать БД cmd:3 */
export async function createDb(
  port: number,
  dbname: string,
  dbpath: string,
  guid: string,
): Promise<CreateDbResponse> {
  const { data } = await apiClient.post('/api3', { cmd: 3, port, dbname, dbpath, guid })
  return data
}

/** Бэкап БД cmd:5 */
export async function backupDb(
  port: number,
  dbname: string,
  dbpath: string,
  backuppath: string,
  guid: string,
): Promise<BackupResponse> {
  const { data } = await apiClient.post('/api3', { cmd: 5, port, dbname, dbpath, backuppath, guid })
  return data
}

/** Восстановление БД cmd:6 */
export async function restoreDb(
  port: number,
  dbname: string,
  dbpath: string,
  backuppath: string,
  guid: string,
): Promise<RestoreResponse> {
  const { data } = await apiClient.post('/api3', { cmd: 6, port, dbname, dbpath, backuppath, guid })
  return data
}

export async function closeIdconnect(
  nums: number[],
  guid: string,
  token: string,
): Promise<{ err?: number }> {
  const { data } = await apiClient.post('/api3', { cmd: 14, nums, guid, token })
  return data
}

export default apiClient
