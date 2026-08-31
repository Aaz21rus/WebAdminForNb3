/** Ответ сервера: авторизация cmd:17 */
export interface LoginResponse {
  cmd: number
  err: number
  msg?: string
  token?: string
  user?: {
    login: string
    name: string
    role: string
  }
}

/** Типы вкладок */
export type TabType = 'query' | 'edit-table' | 'edit-index' | 'diagram' | 'monitoring'

/** Поле таблицы */
export interface Field {
  name: string
  type: string
  pk: boolean
  fk: boolean
  nullable: boolean
  Identity: boolean
  linktable: string
  precision: number
  scale: number
}

/** Индекс */
export interface Index {
  name: string
  table: string
  fields: string[]
  primaryKey: boolean
  unique: boolean
}

/** Таблица БД */
export interface Table {
  tablename: string
  tablename_full: string
  type: string
  fields: Field[]
  owner: string
}

/** База данных (с сервера) */
export interface Database {
  dbname: string
  port: number
  dbpath: string
  run: boolean
  expanded: boolean
  loaded: boolean
  data: Table[]
  indexes: Index[]
  version: string
}

/** Узел дерева меню */
export interface MenuNode {
  name: string
  y: number
  expanded: boolean
  type: 'lvl1' | 'lvl2' | 'lvl3' | 'lvl4' | 'lvl5' | 'lvl6'
  expandedY: number
  choseEl: boolean
  port?: number
  dbpath?: string
  run?: boolean
  childs?: MenuNode[]
  parentId?: string
  parentType?: string
  id?: string
  ind?: number
  tableData?: Table
  fld?: Field
}

/** Вкладка приложения */
export interface AppTab {
  name: string
  active: boolean
  type: TabType
  query: string
  result: number | null
  resulttext: string
  resultMulti: any[]
  status: string
  idconnect: number | null
  error: string[] | false
  editor: any
  db: Database | null
  table: Table | null
}

/** Ответ сервера: список БД cmd:7 */
export interface DBListResponse {
  err?: number
  /** Сервер может не присылать dbname — его извлекают из dbpath (последний сегмент) */
  list: { dbname?: string; port: number; dbpath: string; run: boolean }[]
  guid: string
  trial: boolean
  msg?: string
}

/** Ответ сервера: таблицы cmd:8 */
export interface TablesResponse {
  err?: number
  data: Table[]
  indexes: Index[]
  version: string
  msg?: string
}

/** Ответ сервера: idconnect cmd:11 */
export interface IdConnectResponse {
  err: number
  idconnect?: number
  msg?: string
}
/** Ответ сервера: создание БД cmd:3 */
export interface CreateDbResponse {
  err?: number
  msg?: string
}

/** Ответ сервера: бэкап БД cmd:5 */
export interface BackupResponse {
  err?: number
  msg?: string
}

/** Ответ сервера: восстановление БД cmd:6 */
export interface RestoreResponse {
  err?: number
  msg?: string
}
