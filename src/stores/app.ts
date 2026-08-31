import { defineStore } from 'pinia'
import { ref, computed, markRaw } from 'vue'
import { useRouter } from 'vue-router'
import * as api from '@/api/client'
import type { DBListResponse, MenuNode, Table } from '@/types'
import { buildCreateTableScript } from '@/utils/tableTypes'
import { validatePath, normalizePath } from '@/utils/pathValidation'

export const useAppStore = defineStore('app', () => {
  const router = useRouter()

  const token = ref<string | null>(sessionStorage.getItem('authToken'))
  const guid = ref<string>('')
  const dblist = ref<DBListResponse['list']>([])
  const trial = ref<boolean>(false)
  const menuList = ref<MenuNode[]>([])
  const loading = ref<boolean>(false)
  const dark = ref<boolean>(false)
  const activeDb = ref<any>(null)
  const serverVersion = ref<string>('')
  const globalError = ref<string>('')
  const queryNumber = ref<number>(0)
  const isRunningQuery = ref<boolean>(false)
  const lastIdconnect = ref<number | null>(null)
  const lastQueryNumber = ref<number>(0)
  const portDialog = ref<{
    show: boolean
    port: number
    dbname: string
    dbpath: string
    action: 'start' | 'create' | 'open'
  }>({ show: false, port: 0, dbname: '', dbpath: '', action: 'start' })
  const createDbDialog = ref<{
    show: boolean
    dbname: string
    port: number
    dbpath: string
    error: string
  }>({
    show: false,
    dbname: '',
    port: 0,
    dbpath: '',
    error: '',
  })
  const openDbDialog = ref<{
    show: boolean
    dbname: string
    port: number
    dbpath: string
    error: string
  }>({
    show: false,
    dbname: '',
    port: 0,
    dbpath: '',
    error: '',
  })
  /** Подтверждение пути при открытии БД (если путь заканчивается именем БД) */
  const openDbConfirm = ref<{ show: boolean; message: string }>({ show: false, message: '' })
  /** Данные открытия БД, ожидающие подтверждения пути */
  let pendingOpenData: { name: string; port: number; path: string } | null = null

  // Snackbar (уведомления об успехе/инфо)
  const snackbar = ref<{ show: boolean; message: string; color: string }>({ show: false, message: '', color: 'success' })

  function showSnackbar(message: string, color = 'success'): void {
    snackbar.value = { show: true, message, color }
  }

  /** Показать всплывающую ошибку (красный snackbar) — для действий меню, не SQL */
  function showError(message: string): void {
    showSnackbar(message, 'error')
  }
  // === Защита от параллельных запросов (busy) ===
  // Счётчик активных операций вместо флага: SELECT можно параллельно с бэкапом,
  // но DDL/delete/stop/restore блокируются, пока busy > 0
  const busy = ref<number>(0)
  /**
   * Выполнить операцию исключительно: если сервер занят (busy) — игнорируем.
   * busy снимается в finally ПОСЛЕ всех внутренних await (включая loadDBList).
   */
  async function runExclusive<T>(fn: () => Promise<T>): Promise<T | null> {
    if (busy.value > 0) {
      showSnackbar('Another operation is in progress. Please wait.', 'warning')
      return null
    }
    busy.value++
    try {
      return await fn()
    } finally {
      busy.value--
    }
  }
  const backupDialog = ref<{ show: boolean; dbpath: string; error: string; warning: string }>({
    show: false, dbpath: '', error: '', warning: '',
  })

  // Restore database
  const restoreDialog = ref<{ show: boolean; backuppath: string; error: string; warning: string }>({
    show: false, backuppath: '', error: '', warning: '',
  })
  /** Подтверждение restore (разрушительная операция) */
  const restoreConfirm = ref<{ show: boolean; message: string }>({ show: false, message: '' })
  /** Подтверждение отправки backup при warning по пути */
  const backupWarningConfirm = ref<{ show: boolean; message: string }>({ show: false, message: '' })
  let backupWarningAccepted = false
  /** Подтверждение отправки restore при warning по пути */
  const restoreWarningConfirm = ref<{ show: boolean; message: string }>({ show: false, message: '' })
  let restoreWarningAccepted = false
  /** Данные restore, ожидающие подтверждения */
  let pendingRestoreData: { port: number; dbname: string; dbpath: string; backuppath: string } | null = null
  /** Текущая БД для restore */
  let restoreDbRef: { port: number; dbname: string; dbpath: string } | null = null

  // Delete database confirm
  const deleteConfirm = ref<{ show: boolean; message: string }>({ show: false, message: '' })
  let pendingDeletePort: number | null = null

  // Delete table confirm
  const deleteTableConfirm = ref<{ show: boolean; message: string }>({ show: false, message: '' })
  let pendingDeleteTable: { port: number; tableName: string } | null = null

  // Delete index confirm
  const deleteIndexConfirm = ref<{ show: boolean; message: string }>({ show: false, message: '' })
  let pendingDeleteIndex: { port: number; tableName: string; indexName: string } | null = null

  // Database info / Contacts
  const infoDialog = ref<{
    show: boolean
    dbname: string
    port: number
    version: string
    dbpath: string
    trial: boolean
  }>({ show: false, dbname: '', port: 0, version: '', dbpath: '', trial: false })
  const contactsDialog = ref<{ show: boolean }>({ show: false })
  /** Текущая БД для бэкапа */
  let backupDbRef: { port: number; dbname: string; dbpath: string } | null = null

  /** Формат даты для имени файла бэкапа: YYYY-MM-DD.HH-mm-ss (замена moment) */
  function formatBackupDate(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`
  }

  // Сырые данные
  const rawTablesByPort: Record<number, any[]> = {}
  const rawIndexesByPort: Record<number, any[]> = {}

  const isAuthenticated = computed(() => !!token.value)

  // Вкладки
  interface TabItem {
    id: number
    name: string
    type: 'query' | 'edit-table' | 'edit-index'
    query: string
    resultMulti: any[]
    error: string
    status: string
    idconnect: number | null
    active: boolean
    db?: { port: number; dbname: string; dbpath: string }
    table?: string | null
  }
  let tabIdCounter = 1
  const tabs = ref<TabItem[]>([
    {
      id: 0,
      name: 'Query 1',
      type: 'query',
      query: '',
      resultMulti: [],
      error: '',
      status: '',
      idconnect: null,
      active: true,
    },
  ])
  const activeTab = computed(() => tabs.value.find((t) => t.active) || tabs.value[0])

  // Auth
  async function login(loginName: string, password: string): Promise<string | null> {
    loading.value = true
    try {
      const response = await api.login(loginName, password)
      if (response.err > 0) return response.msg || 'Login failed'
      if (response.token) {
        token.value = response.token
        sessionStorage.setItem('authToken', response.token)
      }
      return null
    } catch (error: any) {
      if (error.message === 'Network Error') {
        return 'The connection is lost. Try running the query again or contact your administrator.'
      }
      return error.message || 'Unknown error'
    } finally {
      loading.value = false
    }
  }

  // DB list

  /** Извлечь имя БД из dbpath (последний сегмент пути, кроссплатформенно) */
  function extractDbName(dbpath: string): string {
    if (!dbpath) return ''
    const clean = dbpath.replace(/[\\/]+$/, '')
    const segs = clean.split(/[\\/]/)
    return segs[segs.length - 1] || ''
  }

  /** Объединить папку с именем БД в полный dbpath (сервер берёт имя из пути) */
  function joinDbPath(dbpath: string, dbname: string): string {
    const clean = dbpath.replace(/[\\/]+$/, '')
    const sep = clean.includes('/') ? '/' : '\\'
    return clean ? `${clean}${sep}${dbname}` : dbname
  }

  async function loadDBList(): Promise<void> {
    if (!token.value) return
    loading.value = true
    try {
      const response = await api.loadDBList(token.value)
      if (response.err) return
      guid.value = response.guid
      trial.value = response.trial
      // Сервер может не присылать dbname — извлекаем его из dbpath (последний сегмент)
      dblist.value = response.list.map((db) => ({
        ...db,
        dbname: db.dbname || extractDbName(db.dbpath),
      }))
      // Схема БД могла измениться на сервере (restore, внешние изменения, SQL)
      // Сбрасываем кэш таблиц/индексов — при следующем клике по БД подтянется свежая схема (cmd:8)
      for (const k of Object.keys(rawTablesByPort)) delete rawTablesByPort[Number(k)]
      for (const k of Object.keys(rawIndexesByPort)) delete rawIndexesByPort[Number(k)]
      buildMenuStructure()
    } catch (error) {
      console.error('[Store] Failed to load DB list:', error)
    } finally {
      loading.value = false
    }
  }

  function buildMenuStructure(): void {
    menuList.value = dblist.value.map((db) => ({
      name: db.dbname || '',
      y: 1,
      expanded: false,
      type: 'lvl1' as const,
      expandedY: 2,
      choseEl: false,
      run: db.run,
      port: db.port,
      dbpath: db.dbpath,
    }))
  }

  // Load tables
  async function loadDbTables(dbPort: number): Promise<void> {
    if (!guid.value || !token.value) return
    // Если БД остановлена — не отправляем cmd:8
    const db = dblist.value.find((d) => d.port === dbPort)
    if (db && !db.run) {
      // Просто удаляем кеш таблиц, чтобы дерево показывало БД без Tables
      delete rawTablesByPort[dbPort]
      delete rawIndexesByPort[dbPort]
      return
    }
    loading.value = true
    try {
      const response = await api.loadTables(dbPort, guid.value, token.value)
      if (response.err) {
        console.error('[Store] loadDbTables error:', response.err, response.msg)
        return
      }
      if (response.version) serverVersion.value = response.version
      updateMenuForDb(dbPort, response.data, response.indexes)
      // Триггерим перерисовку LeftMenu (watch на menuList):
      // rawTablesByPort обновился, но menuList не менялся — пересоздаём ссылку
      menuList.value = [...menuList.value]
    } catch (error) {
      console.error('[Store] Failed to load tables:', error)
    } finally {
      loading.value = false
    }
  }

  function updateMenuForDb(
    dbPort: number,
    tables: Table[],
    indexes: { name: string; table: string; fields: string[] }[],
  ): void {
    const dbMenu = menuList.value.find((m: MenuNode) => m.port === dbPort)
    if (!dbMenu) return

    const enhancedTables = tables.map((td) => {
      const tableIndexes = indexes.filter((idx: any) => idx.table === td.tablename)
      return {
        tablename: td.tablename,
        type: td.type,
        owner: td.owner,
        fields: td.fields,
        _parentPort: dbPort,
        _y: 1,
        _expandedY: 3,
        _type: 'lvl3',
        _expanded: false,
        _columnsExpanded: false,
        _indicesExpanded: false,
        _columnsExpandedY: (td.fields?.length || 0) + 1,
        _indicesExpandedY: tableIndexes.length + 1,
        _indexes: tableIndexes.length > 0 ? tableIndexes : undefined,
      }
    })

    rawTablesByPort[dbPort] = enhancedTables
    rawIndexesByPort[dbPort] = indexes
    ;(dbMenu as any)._tablesExpanded = true
  }

  // Tabs
  function createTab(name?: string, content?: string): void {
    let tabName: string
    const query = content || ''
    if (name) {
      // Открытие файла — вкладка с именем файла
      tabName = name
      tabs.value.forEach((t) => (t.active = false))
    } else {
      // Новый query — генерим Query N (макс+1)
      let maxNum = 0
      for (const t of tabs.value) {
        const match = t.name.match(/^Query (\d+)$/)
        if (match && match[1]) {
          const num = parseInt(match[1], 10)
          if (!isNaN(num) && num > maxNum) maxNum = num
        }
      }
      const nextNum = maxNum + 1
      tabName = `Query ${nextNum}`
      tabs.value.forEach((t) => (t.active = false))
    }
    const newTab: TabItem = {
      id: tabIdCounter++,
      name: tabName,
      type: 'query',
      query,
      resultMulti: [],
      error: '',
      status: '',
      idconnect: null,
      active: true,
    }
    if (guid.value && token.value) {
      api
        .createIdconnect(guid.value, token.value)
        .then((resp) => {
          if (!resp.err && resp.idconnect !== undefined) newTab.idconnect = resp.idconnect
        })
        .catch(() => {})
    }
    tabs.value.push(newTab)
  }

  function closeTab(id: number): void {
    const idx = tabs.value.findIndex((t) => t.id === id)
    if (idx === -1) return
    const wasActive = tabs.value[idx]!.active
    const idconn = tabs.value[idx]!.idconnect
    tabs.value.splice(idx, 1)
    if (idconn !== null && guid.value && token.value) {
      api.closeIdconnect([idconn], guid.value, token.value).catch(() => {})
    }
    if (tabs.value.length === 0) {
      createTab()
      return
    }
    if (wasActive) {
      const newIdx = Math.min(idx, tabs.value.length - 1)
      tabs.value[newIdx]!.active = true
    }
  }

  // === Сохранение/восстановление вкладок (sessionStorage, как в старом) ===
  const TABS_STORAGE_KEY = 'webadmin_tabs'

  /** Сохранить вкладки при закрытии/обновлении браузера (beforeunload) */
  function saveTabsToStorage(): void {
    try {
      sessionStorage.setItem(
        TABS_STORAGE_KEY,
        JSON.stringify({
          tabs: tabs.value.map((t) => ({
            id: t.id,
            name: t.name,
            type: t.type,
            query: t.query,
            resultMulti: t.resultMulti,
            error: t.error,
            status: t.status,
            db: t.db,
            table: t.table,
            // idconnect НЕ сохраняем — он невалиден после рефреша, пересоздаётся
          })),
          activeTabId: activeTab.value?.id ?? tabs.value[0]?.id ?? 0,
          maxId: tabIdCounter,
        }),
      )
    } catch {}
  }

  /** Восстановить вкладки после loadDBList (вызывается из HomeView) */
  function restoreTabs(): void {
    let saved: { tabs: any[]; activeTabId: number; maxId: number } | null = null
    try {
      const raw = sessionStorage.getItem(TABS_STORAGE_KEY)
      if (!raw) return
      saved = JSON.parse(raw)
    } catch {
      return
    }
    if (!saved || !Array.isArray(saved.tabs) || saved.tabs.length === 0) return

    // Синхронизируем счётчик id, чтобы новые вкладки не конфликтовали
    if (saved.maxId && saved.maxId >= tabIdCounter) tabIdCounter = saved.maxId + 1

    // Восстанавливаем ТОЛЬКО query-вкладки (как в старом проекте).
    // edit-table / edit-index — интерактивные сессии без сохранённого состояния
    // (db/table устаревают после рефреша, изменения не сохраняются) — не восстанавливаем.
    const queryTabs = saved.tabs.filter((t) => t.type !== 'edit-table' && t.type !== 'edit-index')

    // Воссоздаём вкладки (с сохранёнными id, idconnect = null)
    tabs.value = queryTabs.map((t) => ({
      id: t.id,
      name: t.name || 'Query',
      type: 'query',
      query: t.query || '',
      resultMulti: t.resultMulti || [],
      error: t.error || '',
      status: t.status || '',
      idconnect: null,
      active: false,
      db: t.db,
      table: t.table,
    }))

    // Ставим активной ту, что была активна на момент закрытия (если она восстановлена)
    const activeId = saved.activeTabId
    const active = tabs.value.find((t) => t.id === activeId)
    if (active) {
      active.active = true
    } else if (tabs.value[0]) {
      tabs.value[0].active = true
    }

    // Очищаем, чтобы не восстановить повторно
    sessionStorage.removeItem(TABS_STORAGE_KEY)
  }

  // Save / download query (как в старом: имя вкладки + .txt)
  function saveActiveTab(): void {
    const tab = activeTab.value
    if (!tab) return
    let filename = tab.name
    if (filename.indexOf('.txt') < 0) filename += '.txt'
    saveFile(filename, tab.query)
  }

  function saveFile(filename: string, content: string): void {
    const pom = document.createElement('a')
    pom.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent(content))
    pom.setAttribute('download', filename)
    pom.style.display = 'none'
    document.body.appendChild(pom)
    pom.click()
    document.body.removeChild(pom)
  }

  // Edit table tab
  function openEditTableTab(db: { port: number; dbname: string; dbpath: string } | null, table: string | null): void {
    if (!db) return
    const dbObj = { port: db.port, dbname: (db as any).dbname || (db as any).name || '', dbpath: db.dbpath || '' }
    tabs.value.forEach((t) => (t.active = false))
    const newTab: TabItem = {
      id: tabIdCounter++,
      name: table ? table : 'Create table',
      type: 'edit-table',
      query: '',
      resultMulti: [],
      error: '',
      status: '',
      idconnect: null,
      active: true,
      db: dbObj,
      table,
    }
    tabs.value.push(newTab)
  }

  // Edit index tab
  function openCreateIndexTab(db: { port: number; dbname: string; dbpath: string } | null, table: string | null): void {
    if (!db) return
    const dbObj = { port: db.port, dbname: (db as any).dbname || (db as any).name || '', dbpath: db.dbpath || '' }
    tabs.value.forEach((t) => (t.active = false))
    const newTab: TabItem = {
      id: tabIdCounter++,
      name: 'Create index',
      type: 'edit-index',
      query: '',
      resultMulti: [],
      error: '',
      status: '',
      idconnect: null,
      active: true,
      db: dbObj,
      table,
    }
    tabs.value.push(newTab)
  }

  // Контекстные команды lvl3 (таблица)
  /** Новая query-вкладка с SELECT TOP 1000 + автозапуск */
  function openSelectTop1000(port: number, tableName: string): void {
    createTab(undefined, `SELECT TOP 1000 * FROM [${tableName}];`)
    // Выполнить после того, как idconnect готов (createTab создаёт его async)
    setTimeout(() => {
      executeCurrentQuery()
    }, 100)
  }

  /** Новая query-вкладка со скриптом CREATE TABLE (генерируется из схемы) */
  function openCreateTableScript(port: number, tableName: string): void {
    const rawTables = rawTablesByPort[port] || []
    const raw = rawTables.find((t: any) => t.tablename === tableName)
    if (!raw || !raw.fields) {
      showError(`Table ${tableName} schema not loaded`)
      return
    }
    const sql = buildCreateTableScript(tableName, raw.fields as any[])
    createTab(undefined, sql)
  }

  /** Обновить список БД + схему (Refresh из контекстного меню). Игнор при busy */
  async function refreshDb(port: number): Promise<void> {
    await runExclusive(async () => {
      await loadDBList()
      await loadDbTables(port)
    })
  }

  // SQL query
  async function executeCurrentQuery(): Promise<void> {
    const tab = activeTab.value
    if (!tab || !activeDb.value || !guid.value || !token.value) return
    // Очищаем предыдущие ошибки и результаты перед новым запросом
    clearGlobalError()
    tab.error = ''
    tab.resultMulti = []
    if (tab.idconnect === null) {
      if (guid.value && token.value) {
        try {
          const resp = await api.createIdconnect(guid.value, token.value)
          if (!resp.err && resp.idconnect !== undefined) tab.idconnect = resp.idconnect
        } catch {}
      }
      if (tab.idconnect === null) return
    }
    isRunningQuery.value = true
    busy.value++
    queryNumber.value++
    tab.status = 'running'
    const currentQueryNumber = queryNumber.value

    lastIdconnect.value = tab.idconnect
    lastQueryNumber.value = currentQueryNumber

    try {
      const results = await api.executeSQL(
        activeDb.value.port,
        tab.query,
        tab.idconnect,
        guid.value,
        token.value,
        currentQueryNumber,
      )
      if (currentQueryNumber !== queryNumber.value) return

      // Сохраняем сырые ответы сервера в resultMulti
      // markRaw: не делаем элементы глубоко реактивными (могут быть 50к+ результатов)
      tab.resultMulti = markRaw(results || [])
      const last = results[results.length - 1]
      tab.status = last?.ready === 1 ? 'Successfully finished' : ''
      tab.error = last?.err ? last.msg || 'Error' : ''

      if (last && last.ready === 0) {
        await pollStatus(tab, currentQueryNumber)
      } else if (last?.ready === 1) {
        // Grid сам загружает данные — loadGridDataForAll удалён
      }
    } catch (error: any) {
      if (currentQueryNumber === queryNumber.value) {
        tab.status = ''
        tab.error = error.message || 'Query failed'
        // SQL-ошибка показывается в ResultGrid через resultMulti/tab.error
      }
    } finally {
      // Декремент всегда — даже если запрос был заменён новым (queryNumber изменился),
      // иначе счётчик busy "протечёт" и заблокирует все последующие операции
      busy.value--
      if (currentQueryNumber === queryNumber.value) {
        isRunningQuery.value = false
      }
    }
  }

  async function pollStatus(tab: TabItem, queryNum: number): Promise<void> {
    while (queryNum === queryNumber.value && isRunningQuery.value) {
      await new Promise((resolve) => setTimeout(resolve, 500))
      if (queryNum !== queryNumber.value) return
      const status = await api.checkStatus(tab.idconnect!, guid.value, token.value!, queryNum)
      if (queryNum !== queryNumber.value) return

      // Обновляем resultMulti новыми данными от сервера
      // markRaw: не реактивим элементы (50к+ результатов)
      tab.resultMulti = markRaw(status || [])
      const last = status[status.length - 1]
      tab.error = last?.err ? last.msg || 'Error' : ''

      if (last?.ready === 1) {
        tab.status = 'Successfully finished'
        tab.error = ''
        // Загружаем данные для каждого SQL-запроса
        // Grid сам загружает данные — loadGridDataForAll удалён
        return
      }
      // Останавливаем polling при ошибке
      if (last?.err) {
        tab.status = ''
        isRunningQuery.value = false
        return
      }
    }
  }

  function cancelQuery(): void {
    const tab = activeTab.value
    clearGlobalError()
    if (tab) {
      tab.error = ''
      tab.resultMulti = []
      tab.status = 'Query stopped'
      if (tab.idconnect !== null && guid.value && token.value) {
        api.cancelRequest(tab.idconnect, guid.value, token.value, queryNumber.value)
      }
    }
    // Декремент только если запрос ещё выполнялся (иначе счётчик уйдёт в минус)
    if (isRunningQuery.value) {
      isRunningQuery.value = false
      busy.value--
    }
  }

  /** Выполнить DDL (CREATE/ALTER TABLE) для редактора таблиц; возвращает ошибку или null */
  async function executeDdl(sql: string, port: number): Promise<string | null> {
    // Защита от параллельных DDL — если сервер занят, игнорируем
    if (busy.value > 0) return 'Server is busy, try again'
    busy.value++
    try {
      if (!guid.value || !token.value) return 'Not authenticated'
      let idconn = lastIdconnect.value
      if (idconn === null) {
        try {
          const resp = await api.createIdconnect(guid.value, token.value)
          if (!resp.err && resp.idconnect !== undefined) idconn = resp.idconnect
        } catch {}
        if (idconn === null) return 'Failed to create connection'
        lastIdconnect.value = idconn
      }
      try {
        queryNumber.value++
        const results = await api.executeSQL(port, sql, idconn, guid.value, token.value, queryNumber.value)
        const last = results[results.length - 1]
        if (last?.err) return last.msg || 'Error executing DDL'
        return null
      } catch (error: any) {
        return error.message || 'Failed to execute DDL'
      }
    } finally {
      busy.value--
    }
  }

  async function stopDb(port: number): Promise<void> {
    await runExclusive(async () => {
      const db = dblist.value.find((d) => d.port === port)
      if (!db) return
      try {
        const resp = await api.stopDb(port, db.dbname || '', db.dbpath, guid.value)
        if (resp.err) return
        await loadDBList()
      } catch {}
    })
  }

  async function startDb(port: number): Promise<void> {
    await runExclusive(async () => {
      // Сначала ищем БД по порту
      const db = dblist.value.find((d) => d.port === port)
      // Если не нашли — возможно это новый порт из диалога, берём данные из portDialog
      if (!db && portDialog.value.dbname) {
        const resp = await api.startDb(
          port,
          portDialog.value.dbname,
          portDialog.value.dbpath,
          guid.value,
        )
        if (resp.err) {
          if (resp.err === 2) {
            portDialog.value = {
              show: true,
              port,
              dbname: portDialog.value.dbname,
              dbpath: portDialog.value.dbpath,
              action: 'start',
            }
          } else {
            showError(resp.msg || `Error starting database (err: ${resp.err})`)
          }
          return
        }
        await loadDBList()
        return
      }
      if (!db) return
      try {
        const resp = await api.startDb(port, db.dbname || '', db.dbpath, guid.value)
        if (resp.err) {
          if (resp.err === 2) {
            portDialog.value = {
              show: true,
              port,
              dbname: db.dbname || '',
              dbpath: db.dbpath,
              action: 'start',
            }
          } else {
            showError(resp.msg || `Error starting database (err: ${resp.err})`)
          }
          return
        }
        await loadDBList()
      } catch {}
    })
  }

  /** Показать confirm перед удалением БД (разрушительная операция) */
  function confirmDeleteDb(db: { port: number; dbname: string } | null): void {
    if (!db) return
    const dbname = (db as any).dbname || (db as any).name || ''
    pendingDeletePort = db.port
    deleteConfirm.value = {
      show: true,
      message: `Are you sure to delete database ${dbname}?`,
    }
  }

  /** Пользователь подтвердил удаление */
  async function proceedDeleteDb(): Promise<void> {
    deleteConfirm.value.show = false
    if (pendingDeletePort === null) return
    const port = pendingDeletePort
    pendingDeletePort = null
    await runExclusive(async () => {
      const db = dblist.value.find((d) => d.port === port)
      if (!db) return
      try {
        const resp = await api.deleteDb(port, db.dbname || '', db.dbpath, guid.value, token.value!)
        if (resp.err) {
          if (resp.err === 401) {
            handleUnauthorized()
            return
          }
          showError(resp.msg || `Error deleting database (err: ${resp.err})`)
          return
        }
        await loadDBList()
        showSnackbar(`Database ${db.dbname} deleted`)
      } catch {}
    })
  }

  /** Показать confirm перед удалением таблицы */
  function confirmDeleteTable(port: number, tableName: string): void {
    pendingDeleteTable = { port, tableName }
    deleteTableConfirm.value = {
      show: true,
      message: `Are you sure to delete table ${tableName}?`,
    }
  }

  /** Пользователь подтвердил удаление таблицы */
  async function proceedDeleteTable(): Promise<void> {
    deleteTableConfirm.value.show = false
    if (!pendingDeleteTable) return
    const { port, tableName } = pendingDeleteTable
    pendingDeleteTable = null
    await runExclusive(async () => {
      try {
        const err = await executeDdl(`DROP TABLE [${tableName}]`, port)
        if (err) {
          showError(err)
          return
        }
        await loadDbTables(port)
        showSnackbar(`Table ${tableName} deleted`)
      } catch {}
    })
  }

  /** Показать confirm перед удалением индекса */
  function confirmDeleteIndex(port: number, tableName: string, indexName: string): void {
    pendingDeleteIndex = { port, tableName, indexName }
    deleteIndexConfirm.value = {
      show: true,
      message: `Are you sure to delete index ${indexName} from table ${tableName}?`,
    }
  }

  /** Пользователь подтвердил удаление индекса */
  async function proceedDeleteIndex(): Promise<void> {
    deleteIndexConfirm.value.show = false
    if (!pendingDeleteIndex) return
    const { port, tableName, indexName } = pendingDeleteIndex
    pendingDeleteIndex = null
    await runExclusive(async () => {
      try {
        const err = await executeDdl(`DROP INDEX [${indexName}] ON [${tableName}]`, port)
        if (err) {
          showError(err)
          return
        }
        await loadDbTables(port)
        showSnackbar(`Index ${indexName} deleted`)
      } catch {}
    })
  }

  // Create database
  function isDbNameValid(name: string): boolean {
    if (!name) return false
    const validletters = 'abcdefghijklmnopqrstuvwxyz1234567890_ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    for (let i = 0; i < name.length; i++) {
      if (validletters.indexOf(name.charAt(i)) === -1) return false
    }
    return true
  }

  function openCreateDbDialog(): void {
    createDbDialog.value = { show: true, dbname: '', port: 0, dbpath: '', error: '' }
  }

  function closeCreateDbDialog(): void {
    createDbDialog.value.show = false
  }

  async function createDatabase(): Promise<void> {
    const dlg = createDbDialog.value
    const trimmedName = dlg.dbname.trim()
    if (!trimmedName) {
      dlg.error = 'Enter database name'
      return
    }
    if (!isDbNameValid(trimmedName)) {
      dlg.error = 'Invalid database name'
      return
    }
    if (dlg.port <= 0 || dlg.port > 65535) {
      dlg.error = 'Invalid port'
      return
    }
    dlg.error = ''
    // Валидация пути (формат, общий для Windows/Linux; существование проверит сервер)
    const pathCheck = validatePath(dlg.dbpath.trim(), { required: false, fieldName: 'Path' })
    if (pathCheck.error) {
      dlg.error = pathCheck.error
      return
    }
    // Валидация прошла — закрываем форму создания БД и отправляем запрос
    const port = dlg.port
    const dbpath = normalizePath(dlg.dbpath.trim())
    dlg.show = false
    await runExclusive(async () => {
      loading.value = true
      try {
        const resp = await api.createDb(port, trimmedName, joinDbPath(dbpath, trimmedName), guid.value)
        if (resp.err) {
          if (resp.err === 301) {
            showError('Administrative server restarted')
          } else {
            switch (resp.err) {
              case 1: {
                // Инфо: показываем сообщение сервера и обновляем список (поведение из старого проекта)
                const mesage = resp.msg?.split(': ')[1] ?? resp.msg
                if (mesage) showError(mesage)
                await loadDBList()
                break
              }
              case 2:
                // Порт занят — открываем portDialog для выбора другого порта
                portDialog.value = { show: true, port, dbname: trimmedName, dbpath, action: 'create' }
                break
              default:
                showError(resp.msg || `Error creating database (err: ${resp.err})`)
                break
            }
          }
          return
        }
        // Успех
        showSnackbar('Database created')
        await loadDBList()
      } catch (error: any) {
        showError(error.message || 'Failed to create database')
      } finally {
        loading.value = false
      }
    })
  }

  /** Повторная попытка создать БД с новым портом (из portDialog при err:2) */
  async function createDatabaseWithPort(port: number): Promise<void> {
    const pd = portDialog.value
    const dbname = pd.dbname.trim()
    if (!dbname || port <= 0 || port > 65535) return
    await runExclusive(async () => {
      loading.value = true
      try {
        const resp = await api.createDb(port, dbname, joinDbPath(pd.dbpath, dbname), guid.value)
        if (resp.err) {
          if (resp.err === 301) {
            showError('Administrative server restarted')
          } else {
            switch (resp.err) {
              case 1: {
                const mesage = resp.msg?.split(': ')[1] ?? resp.msg
                if (mesage) showError(mesage)
                await loadDBList()
                break
              }
              case 2:
                // Порт снова занят — оставляем portDialog открытым с обновлённым портом
                portDialog.value = { show: true, port, dbname, dbpath: pd.dbpath, action: 'create' }
                break
              default:
                showError(resp.msg || `Error creating database (err: ${resp.err})`)
                break
            }
          }
          return
        }
        // Успех
        await loadDBList()
        portDialog.value.show = false
      } catch (error: any) {
        showError(error.message || 'Failed to create database')
      } finally {
        loading.value = false
      }
    })
  }

  // Open database (по сути cmd:1 — запуск БД с ручным указанием пути)
  /** Проверка: заканчивается ли путь именем БД (тогда показываем предупреждение) */
  function endsWithName(path: string, name: string): boolean {
    if (!path) return false
    const cleanPath = path.replace(/[/\\]+$/, '')
    const segments = cleanPath.split(/[/\\]/)
    const lastName = segments[segments.length - 1]
    return lastName === name
  }

  function openOpenDbDialog(): void {
    openDbDialog.value = { show: true, dbname: '', port: 0, dbpath: '', error: '' }
    openDbConfirm.value = { show: false, message: '' }
    pendingOpenData = null
  }

  function closeOpenDbDialog(): void {
    openDbDialog.value.show = false
  }

  /** Отправить запрос на открытие БД (cmd:1) с закрытием формы */
  async function submitOpenDatabase(name: string, port: number, path: string): Promise<void> {
    if (busy.value > 0) {
      showSnackbar('Another operation is in progress. Please wait.', 'warning')
      return
    }
    busy.value++
    loading.value = true
    try {
      const resp = await api.startDb(port, name, path, guid.value)
      if (resp.err) {
        if (resp.err === 301) {
          showError('Administrative server restarted')
        } else {
          switch (resp.err) {
            case 1: {
              const mesage = resp.msg?.split(': ')[1] ?? resp.msg
              if (mesage) showError(mesage)
              await loadDBList()
              break
            }
            case 2:
              // Порт занят — открываем portDialog для выбора другого порта
              portDialog.value = { show: true, port, dbname: name, dbpath: path, action: 'open' }
              break
            default:
              showError(resp.msg || `Error opening database (err: ${resp.err})`)
              break
          }
        }
        return
      }
      // Успех
      await loadDBList()
    } catch (error: any) {
      showError(error.message || 'Failed to open database')
    } finally {
      loading.value = false
      busy.value--
    }
  }

  function openDatabase(): void {
    const dlg = openDbDialog.value
    const trimmedName = dlg.dbname.trim()
    if (!trimmedName) {
      dlg.error = 'Enter database name'
      return
    }
    if (!isDbNameValid(trimmedName)) {
      dlg.error = 'Invalid database name'
      return
    }
    if (dlg.port <= 0 || dlg.port > 65535) {
      dlg.error = 'Invalid port'
      return
    }
    dlg.error = ''
    // Валидация пути (формат, общий для Windows/Linux; существование проверит сервер)
    const pathCheck = validatePath(dlg.dbpath.trim(), { required: true, fieldName: 'Path' })
    if (pathCheck.error) {
      dlg.error = pathCheck.error
      return
    }
    // Снапшот значений до закрытия формы
    const port = dlg.port
    const path = normalizePath(dlg.dbpath.trim())
    // Проверка пути: если заканчивается именем БД — предупреждаем
    if (endsWithName(path, trimmedName)) {
      pendingOpenData = { name: trimmedName, port, path }
      openDbConfirm.value = {
        show: true,
        message: `The database will be opened from this path ${path}/${trimmedName}. Please verify it is correct.`,
      }
      return
    }
    // Путь в порядке — закрываем форму и отправляем
    dlg.show = false
    submitOpenDatabase(trimmedName, port, path)
  }

  /** Пользователь подтвердил путь в confirm-диалоге */
  function confirmOpenDatabase(): void {
    openDbConfirm.value.show = false
    if (!pendingOpenData) return
    const { name, port, path } = pendingOpenData
    pendingOpenData = null
    openDbDialog.value.show = false
    submitOpenDatabase(name, port, path)
  }

  /** Повторная попытка открыть БД с новым портом (из portDialog при err:2) */
  async function openDatabaseWithPort(port: number): Promise<void> {
    const pd = portDialog.value
    const dbname = pd.dbname.trim()
    if (!dbname || port <= 0 || port > 65535) return
    if (busy.value > 0) {
      showSnackbar('Another operation is in progress. Please wait.', 'warning')
      return
    }
    busy.value++
    loading.value = true
    try {
      const resp = await api.startDb(port, dbname, pd.dbpath, guid.value)
      if (resp.err) {
        if (resp.err === 301) {
          showError('Administrative server restarted')
        } else {
          switch (resp.err) {
            case 1: {
              const mesage = resp.msg?.split(': ')[1] ?? resp.msg
              if (mesage) showError(mesage)
              await loadDBList()
              break
            }
            case 2:
              // Порт снова занят — оставляем portDialog открытым с обновлённым портом
              portDialog.value = { show: true, port, dbname, dbpath: pd.dbpath, action: 'open' }
              break
            default:
              showError(resp.msg || `Error opening database (err: ${resp.err})`)
              break
          }
        }
        return
      }
      // Успех
      await loadDBList()
      portDialog.value.show = false
    } catch (error: any) {
      showError(error.message || 'Failed to open database')
    } finally {
      loading.value = false
      busy.value--
    }
  }

  // Backup database (cmd:5)
  function openBackupDialog(db: { port: number; dbname: string; dbpath: string } | null): void {
    if (!db) return
    setActiveDb(db.port)
    const dbname = (db as any).dbname || (db as any).name || ''
    backupDbRef = { port: db.port, dbname, dbpath: db.dbpath || '' }
    // Сгенерированный путь: только имя файла (без dbpath), как в старом проекте
    const fileName = `${dbname}.${formatBackupDate(new Date())}`
    const suggested = `\\${fileName}`
    backupDialog.value = { show: true, dbpath: suggested, error: '', warning: '' }
    backupWarningAccepted = false
    backupWarningConfirm.value = { show: false, message: '' }
  }

  function closeBackupDialog(): void {
    backupDialog.value.show = false
  }

  async function backupDatabase(): Promise<void> {
    const dlg = backupDialog.value
    const backuppath = dlg.dbpath.trim()
    if (!backuppath) {
      dlg.error = 'Enter backup path'
      return
    }
    const pathCheck = validatePath(backuppath, { required: true, fieldName: 'Backup path' })
    if (pathCheck.error) {
      dlg.error = pathCheck.error
      dlg.warning = ''
      return
    }
    dlg.warning = pathCheck.warning
    if (pathCheck.warning && !backupWarningAccepted) {
      // Показываем модалку подтверждения — НЕ отправляем
      backupWarningConfirm.value = { show: true, message: pathCheck.warning }
      return
    }
    if (!backupDbRef) {
      dlg.error = 'No database selected'
      return
    }
    dlg.error = ''
    // Снапшот данных до закрытия формы
    const db = backupDbRef
    const path = backuppath
    dlg.show = false
    if (busy.value > 0) {
      showSnackbar('Another operation is in progress. Please wait.', 'warning')
      return
    }
    busy.value++
    loading.value = true
    try {
      const resp = await api.backupDb(db.port, db.dbname, db.dbpath, path, guid.value)
      if (resp.err) {
        if (resp.err === 301) {
          showError('Administrative server restarted')
        } else {
          showError(resp.msg || `Error backing up database (err: ${resp.err})`)
        }
        return
      }
      // Успех
      showSnackbar('Database backup saved!')
    } catch (error: any) {
      showError(error.message || 'Failed to backup database')
    } finally {
      loading.value = false
      busy.value--
    }
  }

  /** Пользователь подтвердил отправку backup, несмотря на warning */
  function confirmBackupWithWarning(): void {
    backupWarningConfirm.value.show = false
    backupWarningAccepted = true
    void backupDatabase()
  }

  /** Пользователь отменил backup из-за warning */
  function cancelBackupWarning(): void {
    backupWarningConfirm.value.show = false
    backupWarningAccepted = false
  }

  // Restore database (cmd:6)
  function openRestoreDialog(db: { port: number; dbname: string; dbpath: string } | null): void {
    if (!db) return
    setActiveDb(db.port)
    const dbname = (db as any).dbname || (db as any).name || ''
    restoreDbRef = { port: db.port, dbname, dbpath: db.dbpath || '' }
    restoreDialog.value = { show: true, backuppath: '', error: '', warning: '' }
    restoreWarningAccepted = false
    restoreWarningConfirm.value = { show: false, message: '' }
    restoreConfirm.value = { show: false, message: '' }
    pendingRestoreData = null
  }

  function closeRestoreDialog(): void {
    restoreDialog.value.show = false
  }

  function restoreDatabase(): void {
    const dlg = restoreDialog.value
    const backuppath = dlg.backuppath.trim()
    if (!backuppath) {
      dlg.error = 'You should provide backup path'
      return
    }
    const pathCheck = validatePath(backuppath, {
      required: true,
      requireBackupExt: true,
      fieldName: 'Backup path',
    })
    if (pathCheck.error) {
      dlg.error = pathCheck.error
      dlg.warning = ''
      return
    }
    dlg.warning = pathCheck.warning
    if (pathCheck.warning && !restoreWarningAccepted) {
      // Показываем модалку подтверждения — НЕ отправляем
      restoreWarningConfirm.value = { show: true, message: pathCheck.warning }
      return
    }
    if (!restoreDbRef) {
      dlg.error = 'No database selected'
      return
    }
    dlg.error = ''
    // Снапшот данных; форма остаётся открытой до подтверждения
    const db = restoreDbRef
    pendingRestoreData = { port: db.port, dbname: db.dbname, dbpath: db.dbpath, backuppath }
    restoreConfirm.value = {
      show: true,
      message: `Backup will be restored to ${db.dbname}. Continue?`,
    }
  }

  /** Пользователь подтвердил restore — закрываем форму и отправляем cmd:6 */
  async function confirmRestore(): Promise<void> {
    restoreConfirm.value.show = false
    if (!pendingRestoreData) return
    const { port, dbname, dbpath, backuppath } = pendingRestoreData
    pendingRestoreData = null
    restoreDialog.value.show = false
    if (busy.value > 0) {
      showSnackbar('Another operation is in progress. Please wait.', 'warning')
      return
    }
    busy.value++
    loading.value = true
    try {
      const resp = await api.restoreDb(port, dbname, dbpath, backuppath, guid.value)
      if (resp.err) {
        if (resp.err === 301) {
          showError('Administrative server restarted')
        } else {
          const msg = resp.msg || ''
          // E201: БД запущена — показываем подсказку остановить БД
          if (msg.startsWith('E201')) {
            showError(`Stop ${dbname}, before restore`)
          } else {
            showError(msg || `Error restoring database (err: ${resp.err})`)
          }
        }
        return
      }
      // Успех
      await loadDBList()
      showSnackbar('Backup restored!')
    } catch (error: any) {
      showError(error.message || 'Failed to restore database')
    } finally {
      loading.value = false
      busy.value--
    }
  }

  /** Пользователь подтвердил отправку restore, несмотря на warning */
  function confirmRestoreWithWarning(): void {
    restoreWarningConfirm.value.show = false
    restoreWarningAccepted = true
    void restoreDatabase()
  }

  /** Пользователь отменил restore из-за warning */
  function cancelRestoreWarning(): void {
    restoreWarningConfirm.value.show = false
    restoreWarningAccepted = false
  }

  // Database info / Contacts
  function openInfoDialog(db: { port: number; dbname: string; dbpath: string } | null): void {
    if (!db) return
    setActiveDb(db.port)
    const dbname = (db as any).dbname || (db as any).name || ''
    infoDialog.value = {
      show: true,
      dbname,
      port: db.port,
      version: serverVersion.value || '',
      dbpath: db.dbpath || '',
      trial: trial.value,
    }
  }

  function closeInfoDialog(): void {
    infoDialog.value.show = false
  }

  function openContactsDialog(): void {
    contactsDialog.value.show = true
  }

  function closeContactsDialog(): void {
    contactsDialog.value.show = false
  }

  // function setActiveDb(port: number): void {
  function setActiveDb(port: number): void {
    activeDb.value = dblist.value.find((db) => db.port === port) || null
  }

  function logout(): void {
    token.value = null
    guid.value = ''
    dblist.value = []
    menuList.value = []
    trial.value = false
    sessionStorage.removeItem('authToken')
    router.push('/login')
  }

  function handleUnauthorized(): void {
    logout()
  }
  function toggleDarkTheme(): void {
    dark.value = !dark.value
  }
  function clearGlobalError(): void {
    globalError.value = ''
  }
  return {
    token,
    guid,
    dblist,
    trial,
    menuList,
    loading,
    dark,
    activeDb,
    serverVersion,
    globalError,
    rawTablesByPort,
    rawIndexesByPort,
    isAuthenticated,
    login,
    loadDBList,
    loadDbTables,
    logout,
    handleUnauthorized,
    toggleDarkTheme,
    clearGlobalError,
    snackbar,
    showSnackbar,
    showError,
    setActiveDb,
    createTab,
    closeTab,
    saveActiveTab,
    openEditTableTab,
    openCreateIndexTab,
    openSelectTop1000,
    openCreateTableScript,
    refreshDb,
    saveTabsToStorage,
    restoreTabs,
    tabs,
    activeTab,
    executeCurrentQuery,
    cancelQuery,
    executeDdl,
    stopDb,
    startDb,
    deleteConfirm,
    confirmDeleteDb,
    proceedDeleteDb,
    deleteTableConfirm,
    confirmDeleteTable,
    proceedDeleteTable,
    deleteIndexConfirm,
    confirmDeleteIndex,
    proceedDeleteIndex,
    createDbDialog,
    openCreateDbDialog,
    closeCreateDbDialog,
    createDatabase,
    createDatabaseWithPort,
    openDbDialog,
    openDbConfirm,
    openOpenDbDialog,
    closeOpenDbDialog,
    openDatabase,
    confirmOpenDatabase,
    openDatabaseWithPort,
    backupDialog,
    openBackupDialog,
    closeBackupDialog,
    backupDatabase,
    backupWarningConfirm,
    confirmBackupWithWarning,
    cancelBackupWarning,
    restoreDialog,
    restoreConfirm,
    openRestoreDialog,
    closeRestoreDialog,
    restoreDatabase,
    confirmRestore,
    restoreWarningConfirm,
    confirmRestoreWithWarning,
    cancelRestoreWarning,
    infoDialog,
    contactsDialog,
    openInfoDialog,
    closeInfoDialog,
    openContactsDialog,
    closeContactsDialog,
    queryNumber,
    isRunningQuery,
    busy,
    lastIdconnect,
    lastQueryNumber,
    portDialog,
  }
})
