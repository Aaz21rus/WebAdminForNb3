<template>
  <div
    class="elWrap"
    :class="{ darkTheme: store.dark }"
    style="height: 100%"
    @contextmenu.prevent
    @click.left="showMenu = false"
  >
    <div
      ref="scrollContainerRef"
      class="scroll-container"
      @scroll="onScroll"
      :style="{ height: containerPxHeight + 'px' }"
    >
      <div class="spacer" :style="{ height: totalHeight + 'px' }" />
      <div class="items-wrapper" :style="{ transform: 'translateY(' + offsetY + 'px)' }">
        <div
          v-for="it in visibleItems"
          :key="it.id"
          :class="['treerow ' + it.node.type, it.node.choseEl ? 'clkEl' : '']"
          @click="clickEem(it.node)"
          @contextmenu.prevent="(getDbName(it.node), showCntx($event, it.node))"
        >
          <span :class="classGet(it.node)"
            >{{ it.node.name }} {{ it.node._isVirtual ? '' : it.node.port }}</span
          >
          <span v-if="it.node.type === 'lvl2'"
            >({{ it.node.expandedY ? it.node.expandedY - 1 : 0 }})</span
          >
          <span v-if="it.node.type === 'lvl4' && it.node.name === 'Columns'"
            >({{ it.node.expandedY ? it.node.expandedY - 1 : 0 }})</span
          >
          <span v-if="it.node.type === 'lvl4' && it.node.name === 'Indices'"
            >({{ it.node.expandedY ? it.node.expandedY - 1 : 0 }})</span
          >
          <span v-if="it.node.type === 'lvl5' && it.node.fld" class="otherinfo">{{
            typePrecision(it.node.fld)
          }}</span>
        </div>
      </div>
    </div>

    <div
      v-if="showMenu"
      class="context-menu"
      :class="{ 'context-menu-dark': store.dark }"
      :style="{ left: x + 'px', top: y + 'px', position: 'fixed', zIndex: 1000 }"
    >
      <div
        v-for="(item, index) in items"
        :key="index"
        class="context-menu-item"
        @click="clicCtxMenu(item)"
      >
        {{ item }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useAppStore } from '@/stores/app'

const store = useAppStore()

const ITEM_HEIGHT = 20
const BUFFER = 10

// === Виртуальный скролл — без полного flatList ===
// Строим только видимую часть, общее количество считаем отдельно

interface FlatItem {
  id: string
  node: any
  depth: number
}

/** Состояние раскрытия Tables для каждой БД (ключ — port) — НЕ реактивное */
const tablesExpanded: Record<number, boolean> = {}
/** Состояние раскрытия БД (lvl1) — ключ port — НЕ реактивное */
const dbExpanded: Record<number, boolean> = {}

/** Подсчитать общее количество строк в дереве (быстро, без создания объектов) */
function calculateTotalRows(): number {
  let count = 0

  function walk(nodes: any[]) {
    for (const node of nodes) {
      count++
      if (node.type === 'lvl1' && dbExpanded[node.port] && store.rawTablesByPort[node.port]) {
        const rawTables = store.rawTablesByPort[node.port]
        const isTblExp = !!tablesExpanded[node.port]
        count++ // Tables
        if (isTblExp && rawTables) {
          count += rawTables.length // таблицы
          for (const t of rawTables) {
            if (t._expanded) {
              count++ // Columns
              if (t._columnsExpanded && t.fields) count += t.fields.length
              count++ // Indices
              if (t._indicesExpanded && t._indexes) {
                for (const idx of t._indexes) {
                  count++ // индекс
                  if (idx._expanded && idx.fields) count += idx.fields.length
                }
              }
            }
          }
        }
        continue
      }
      if (node.expanded && node.childs && node.childs.length > 0) {
        walk(node.childs)
      }
    }
  }

  walk(store.menuList)
  return count
}

/** Собрать строки для видимого диапазона (start..end) */
function buildVisibleRange(start: number, end: number): FlatItem[] {
  const result: FlatItem[] = []
  let counter = 0
  let globalIdx = 0

  function walk(nodes: any[], depth: number) {
    for (const node of nodes) {
      if (globalIdx >= end) return

      if (globalIdx >= start) {
        result.push({ id: node.id || `n${counter++}`, node, depth })
      }
      globalIdx++

      if (node.type === 'lvl1' && dbExpanded[node.port] && store.rawTablesByPort[node.port]) {
        const rawTables = store.rawTablesByPort[node.port]
        const isTblExp = !!tablesExpanded[node.port]
        const tableCount = rawTables ? rawTables.length : 0
        const tn = {
          name: 'Tables',
          type: 'lvl2',
          expanded: isTblExp,
          expandedY: tableCount + 1,
          _parentPort: node.port,
        }
        // Tables
        if (globalIdx >= start) {
          result.push({ id: `tables-${counter++}`, node: tn, depth: depth + 1 })
        }
        globalIdx++
        if (globalIdx >= end) return

        if (isTblExp && rawTables) {
          for (const t of rawTables) {
            if (globalIdx >= end) return
            if (globalIdx >= start) {
              result.push({
                id: `t-${t.tablename}-${counter++}`,
                node: {
                  name: t.tablename,
                  type: 'lvl3',
                  _y: 1,
                  _expandedY: 3,
                  _expanded: t._expanded || false,
                  _parentPort: node.port,
                  _rawTable: t,
                  y: 1,
                  expandedY: 3,
                  expanded: t._expanded || false,
                  choseEl: false,
                },
                depth: depth + 2,
              })
            }
            globalIdx++
            if (globalIdx >= end) return

            if (t._expanded) {
              // Columns
              if (globalIdx >= start) {
                result.push({
                  id: `c-${t.tablename}-${counter++}`,
                  node: {
                    name: 'Columns',
                    type: 'lvl4',
                    y: 1,
                    expandedY: t._columnsExpandedY || 1,
                    expanded: t._columnsExpanded || false,
                    choseEl: false,
                    _isVirtual: true,
                    _rawTable: t,
                  },
                  depth: depth + 3,
                })
              }
              globalIdx++
              if (globalIdx >= end) return

              if (t._columnsExpanded && t.fields) {
                for (const f of t.fields) {
                  if (globalIdx >= end) return
                  if (globalIdx >= start) {
                    result.push({
                      id: `f-${t.tablename}-${f.name}-${counter++}`,
                      node: { ...f, type: 'lvl5', y: 1, expandedY: 1, choseEl: false, fld: f },
                      depth: depth + 4,
                    })
                  }
                  globalIdx++
                  if (globalIdx >= end) return
                }
              }

              // Indices
              if (globalIdx >= start) {
                result.push({
                  id: `i-${t.tablename}-${counter++}`,
                  node: {
                    name: 'Indices',
                    type: 'lvl4',
                    y: 1,
                    expandedY: t._indicesExpandedY || 1,
                    expanded: t._indicesExpanded || false,
                    choseEl: false,
                    _isVirtual: true,
                    _rawTable: t,
                  },
                  depth: depth + 3,
                })
              }
              globalIdx++
              if (globalIdx >= end) return

              if (t._indicesExpanded && t._indexes) {
                for (const idx of t._indexes) {
                  if (globalIdx >= end) return
                  if (globalIdx >= start) {
                    result.push({
                      id: `idx-${t.tablename}-${idx.name}-${counter++}`,
                      node: {
                        ...idx,
                        y: 1,
                        expandedY: idx._expandedY || 1,
                        expanded: idx._expanded || false,
                        choseEl: false,
                        _isVirtual: true,
                        type: 'lvl5',
                        _rawIdx: idx,
                      },
                      depth: depth + 4,
                    })
                  }
                  globalIdx++
                  if (globalIdx >= end) return

                  if (idx._expanded && idx.fields) {
                    for (const cf of idx.fields) {
                      if (globalIdx >= end) return
                      if (globalIdx >= start) {
                        const fieldName = typeof cf === 'string' ? cf : cf?.name || ''
                        result.push({
                          id: `icf-${t.tablename}-${idx.name}-${fieldName}-${counter++}`,
                          node: {
                            name: fieldName,
                            type: 'lvl6',
                            y: 1,
                            expandedY: 1,
                            choseEl: false,
                          },
                          depth: depth + 4, // lvl6 на уровне lvl5
                        })
                      }
                      globalIdx++
                      if (globalIdx >= end) return
                    }
                  }
                }
              }
            }
          }
        }
        continue
      }

      if (node.expanded && node.childs && node.childs.length > 0) {
        walk(node.childs, depth + 1)
      }
    }
  }

  walk(store.menuList, 0)
  return result
}

/** Общее количество строк (для скролла) */
/** Ключ для пересчёта totalHeight (меняется только при раскрытии/сворачивании) */
const heightKey = ref(0)

/** Общее количество строк (для скролла) — кэшируется, пересчёт только по heightKey */
const totalHeight = computed(() => {
  void heightKey.value
  return calculateTotalRows() * ITEM_HEIGHT
})

/** Вызвать при любом раскрытии/сворачивании узла */
function invalidateHeight() {
  heightKey.value++
}

const scrollContainerRef = ref<HTMLElement | null>(null)
const containerPxHeight = ref(window.innerHeight - 30 - 40)
const scrollTop = ref(0)
/** Флаг для принудительного перестроения visibleItems */
const rebuildKey = ref(0)

const visibleCount = computed(() => Math.ceil(containerPxHeight.value / ITEM_HEIGHT) + BUFFER)
const itemShowBegin = computed(() => Math.floor(scrollTop.value / ITEM_HEIGHT))
const offsetY = computed(() => itemShowBegin.value * ITEM_HEIGHT)

const visibleItems = computed(() => {
  void rebuildKey.value
  const start = itemShowBegin.value
  const end = Math.min(start + visibleCount.value, Math.ceil(totalHeight.value / ITEM_HEIGHT))
  return buildVisibleRange(start, end)
})

function onScroll() {
  if (scrollContainerRef.value) scrollTop.value = scrollContainerRef.value.scrollTop
}

function rebuildVisible() {
  rebuildKey.value++
}

function updatePxHeight() {
  containerPxHeight.value = window.innerHeight - 30 - 40
}

onMounted(() => window.addEventListener('resize', updatePxHeight))
onBeforeUnmount(() => window.removeEventListener('resize', updatePxHeight))

watch(
  () => store.menuList,
  () => rebuildVisible(),
  { deep: true },
)

// При обновлении списка БД (start/stop/delete/refresh) — сбрасываем состояние раскрытия
watch(
  () => store.dblist,
  () => {
    Object.keys(dbExpanded).forEach((k) => {
      dbExpanded[Number(k)] = false
    })
    Object.keys(tablesExpanded).forEach((k) => {
      tablesExpanded[Number(k)] = false
    })
    invalidateHeight()
    rebuildVisible()
  },
)
// === Методы ===

const showMenu = ref(false)
const x = ref(0)
const y = ref(0)
const items = ref<string[]>([])
const cldEl = ref<any>(null)
const elemClicked = ref<any>(null)

const itemsLvl1 = ['Refresh', 'Stop', 'Start', 'Backup', 'Restore', 'Delete', 'Database info']
const itemsLvl2 = ['Create']
const itemsLvl3 = ['Select top 1000', 'Modify structure', 'Create table', 'Delete']
const itemsLvl5 = ['Delete']

function typePrecision(fld: any) {
  if (!fld) return ''
  const typemap: Record<string, string> = {
    '1-0': 'varchar',
    '2-0': 'int',
    '3-0': 'bigint',
    '4-0': 'double',
    '5-0': 'datetime',
    '6-0': 'bit',
    '7-0': 'date',
    '9-0': 'varbinary',
    '10-0': 'nvarchar',
    '11-0': 'rowversion',
    '12-0': 'decimal',
  }
  const key = `${fld.type}-${fld.scale}`
  let type = typemap[key] || 'unknown'
  let val = ''
  if (fld.precision !== 0 && fld.precision !== -1) {
    if (fld.type === 12) {
      type = 'decimal'
      val = ` (${fld.precision},${fld.scale}) `
    } else {
      val = ` (${fld.precision}) `
    }
  } else if (fld.precision === -1) {
    val = ' (max) '
  }
  const nullable = fld.nullable === 1 ? '' : ' NOT'
  return `[${type}${val}${nullable} NULL]`
}

function classGet(el: any) {
  let str = ''
  if (el.type === 'lvl1') {
    str += 'db '
    str += dbExpanded[el.port] ? 'expanded ' : 'collapsed '
    if (!el.run) str += 'stop'
  }
  if (['lvl2', 'lvl3', 'lvl4'].includes(el.type)) {
    str += 'db '
    str += el.expanded ? 'expanded ' : 'collapsed '
  }
  if (el.type === 'lvl5' && !el.fld) {
    str += 'db '
    str += el.expanded ? 'expanded ' : 'collapsed '
  }
  return str
}

async function clickEem(el: any) {
  if (elemClicked.value) elemClicked.value.choseEl = false
  el.choseEl = true
  elemClicked.value = el

  if (el.type === 'lvl6') return

  // lvl1 — БД
  if (el.type === 'lvl1') {
    if (!el.run) return
    if (el.port) store.setActiveDb(el.port)
    if (el.port && !store.rawTablesByPort[el.port]) {
      await store.loadDbTables(el.port)
    }
    if (el.port) {
      dbExpanded[el.port] = !dbExpanded[el.port]
    }
    invalidateHeight()
    rebuildVisible()
    return
  }

  // lvl2 — Tables
  if (el.type === 'lvl2') {
    if (el._parentPort) store.setActiveDb(el._parentPort)
    if (el._parentPort) {
      tablesExpanded[el._parentPort] = !tablesExpanded[el._parentPort]
    }
    invalidateHeight()
    rebuildVisible()
    return
  }

  // Виртуальная lvl3 — таблица из _rawTables
  if (el.type === 'lvl3' && el._rawTable) {
    const port = el._parentPort || el._rawTable?._parentPort
    if (port) store.setActiveDb(port)
    const t = el._rawTable
    t._expanded = !t._expanded
    invalidateHeight()
    rebuildVisible()
    return
  }

  // lvl4 — Columns / Indices (виртуальные, состояние в _rawTable)
  if (el.type === 'lvl4' && el._rawTable) {
    const t = el._rawTable
    if (t._parentPort) store.setActiveDb(t._parentPort)
    if (el.name === 'Columns') {
      t._columnsExpanded = !t._columnsExpanded
    } else if (el.name === 'Indices') {
      t._indicesExpanded = !t._indicesExpanded
    }
    invalidateHeight()
    rebuildVisible()
    return
  }

  // lvl5 — индекс (виртуальный)
  // lvl5 — индекс (виртуальный)
  if (el.type === 'lvl5') {
    const rawTable = el._rawIdx?._rawTable || el._rawTable
    if (rawTable?._parentPort) store.setActiveDb(rawTable._parentPort)
    if (el._rawIdx) {
      el._rawIdx._expanded = !el._rawIdx._expanded
    } else {
      el._expanded = !el._expanded
    }
    invalidateHeight()
    rebuildVisible()
    return
  }

  if (el.fld) return
  el.expanded = !el.expanded
  invalidateHeight()
  rebuildVisible()
}

function getDbName(obj: any) {
  // Для виртуальных lvl4 (Columns/Indices) — ищем через _rawTable
  if (obj._isVirtual && obj._rawTable && obj._rawTable._parentPort) {
    store.activeDb = store.dblist.find((db) => db.port === obj._rawTable._parentPort) || null
    return
  }
  if (obj.type === 'lvl1') {
    store.activeDb = store.dblist.find((db) => db.port === obj.port) || null
    return
  }
  // Для виртуальных lvl3 — parentPort
  if (obj._isVirtual && obj._parentPort) {
    store.activeDb = store.dblist.find((db) => db.port === obj._parentPort) || null
    return
  }
  let current = obj
  while (current) {
    if (current.type === 'lvl1') {
      store.activeDb = store.dblist.find((db) => db.port === current.port) || null
      return
    }
    if (current.parentId) {
      current = store.menuList.find(
        (m: any) => m.port === current.parentId || m.id === current.parentId,
      )
    } else {
      break
    }
  }
}

function showCntx(event: MouseEvent, el: any) {
  cldEl.value = el
  getDbName(el)

  switch (el.type) {
    case 'lvl1':
      items.value = [...itemsLvl1]
      if (el.run) items.value.splice(2, 1)
      else items.value.splice(1, 1)
      break
    case 'lvl2':
      items.value = [...itemsLvl2]
      break
    case 'lvl4':
      if (el.name === 'Indices') items.value = [...itemsLvl2]
      else return
      break
    case 'lvl3':
    case 'lvl3_virtual':
      items.value = [...itemsLvl3]
      break
    case 'lvl5':
      // Индекс (lvl5 с _rawIdx) — меню Delete; поле (lvl5 с fld) — без меню
      if (el._rawIdx) items.value = [...itemsLvl5]
      else return
      break
    default:
      return
  }

  x.value = event.clientX
  y.value = event.clientY
  nextTick(() => {
    showMenu.value = true
  })
}

function clicCtxMenu(item: string) {
  showMenu.value = false
  if (item === 'close') return
  const el = cldEl.value
  if (!el) return

  switch (item) {
    case 'Refresh':
      if (el.port) {
        store.setActiveDb(el.port)
        // Сначала обновляем список БД (чтобы получить актуальный run), потом схему таблиц
        store.loadDBList().then(() => {
          store.loadDbTables(el.port).then(() => {
            rebuildVisible()
            invalidateHeight()
          })
        })
      }
      break
    case 'Stop':
      if (el.port) {
        store.stopDb(el.port)
      }
      break
    case 'Start':
      if (el.port) {
        store.startDb(el.port)
      }
      break
    case 'Delete':
      // lvl1 (БД) — удалить базу; lvl3 (таблица) — удалить таблицу; lvl5 (индекс) — удалить индекс
      if (el.type === 'lvl3' && el._parentPort && el._rawTable?.tablename) {
        store.confirmDeleteTable(el._parentPort, el._rawTable.tablename)
      } else if (el.type === 'lvl5' && el.name && el._rawIdx?.table && store.activeDb) {
        // Индекс: имя = el.name, таблица = _rawIdx.table, порт из activeDb
        store.confirmDeleteIndex(store.activeDb.port, el._rawIdx.table, el.name)
      } else if (store.activeDb) {
        store.confirmDeleteDb(store.activeDb)
      }
      break
    case 'Backup':
      if (store.activeDb) {
        store.openBackupDialog(store.activeDb)
      }
      break
    case 'Restore':
      if (store.activeDb) {
        store.openRestoreDialog(store.activeDb)
      }
      break
    case 'Database info':
      if (store.activeDb) {
        store.openInfoDialog(store.activeDb)
      }
      break
    case 'Create':
      // lvl2 (Tables) — создать новую таблицу
      if (el.type === 'lvl2' && store.activeDb) {
        store.openEditTableTab(store.activeDb, null)
      }
      // lvl4 (Indices) — создать индекс для таблицы
      if (el.type === 'lvl4' && el._rawTable?.tablename && el._rawTable._parentPort) {
        const db = store.dblist.find((d) => d.port === el._rawTable._parentPort) || null
        store.openCreateIndexTab(db, el._rawTable.tablename)
      }
      break
    case 'Modify structure':
      // lvl3 (таблица) — редактировать структуру
      if (store.activeDb && el._rawTable?.tablename) {
        store.openEditTableTab(store.activeDb, el._rawTable.tablename)
      }
      break
    case 'Select top 1000':
      // lvl3 (таблица) — SELECT TOP 1000 в новую вкладку + автозапуск
      if (el._parentPort && el._rawTable?.tablename) {
        store.openSelectTop1000(el._parentPort, el._rawTable.tablename)
      }
      break
    case 'Create table':
      // lvl3 (таблица) — скрипт CREATE TABLE в новую вкладку
      if (el._parentPort && el._rawTable?.tablename) {
        store.openCreateTableScript(el._parentPort, el._rawTable.tablename)
      }
      break
    default:
      console.log(`[LeftMenu] Menu click: ${item}`, el)
  }
}
</script>

<style scoped>
.otherinfo {
  color: blueviolet;
  font-size: 11px;
}
.context-menu-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 999;
}
.context-menu {
  position: fixed;
  background: white;
  border: 1px solid #ccc;
  border-radius: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  padding: 4px 0;
  min-width: 140px;
  z-index: 1000;
}
.context-menu-item {
  padding: 6px 16px;
  cursor: pointer;
  font-size: 13px;
  color: #555;
  white-space: nowrap;
}
.context-menu-item:hover {
  background: rgba(127, 127, 127, 0.75);
  color: white;
}

/* Тёмная тема контекстного меню (GitHub Dark) */
.context-menu-dark {
  background: var(--dark-surface);
  border: 1px solid var(--dark-border);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
}
.context-menu-dark .context-menu-item {
  color: var(--dark-text);
}
.context-menu-dark .context-menu-item:hover {
  background: var(--dark-hover);
  color: var(--dark-text);
}

.elWrap {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
}
.scroll-container {
  overflow-y: auto;
  overflow-x: hidden;
  position: relative;
}
.spacer {
  pointer-events: none;
}
.items-wrapper {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  will-change: transform;
}
.darkTheme {
  background-color: var(--dark-bg);
}
.v-list-item__title {
  font-size: 13px;
}
.v-list-item {
  min-height: 20px;
  cursor: pointer;
  padding: 0 10px;
}
.v-list-item:hover {
  background: rgba(127, 127, 127, 0.75);
}
.v-list-item:hover .v-list-item__title {
  color: white;
}
.clkEl {
  background: rgba(127, 127, 127, 0.75);
}
.treerow {
  white-space: nowrap;
  width: 100%;
  cursor: pointer;
  height: 20px;
  line-height: 20px;
}
.treerow:hover {
  background-color: rgba(127, 127, 127, 0.75);
}
.lvl1 {
  padding-left: 14px;
}
.lvl2 {
  padding-left: 27px;
}
.lvl3 {
  padding-left: 40px;
}
.lvl4 {
  padding-left: 53px;
}
.lvl5 {
  padding-left: 66px;
}
.lvl6 {
  padding-left: 79px;
}
.db.collapsed::before {
  content: '+';
  display: inline-block;
  font-size: 15px;
  font-weight: 900;
  color: #326690;
  margin-right: 5px;
  width: 8px;
}
.db.expanded::before {
  content: '-';
  display: inline-block;
  font-size: 15px;
  font-weight: 900;
  color: #326690;
  margin-right: 5px;
  width: 8px;
}
.db.stop::before {
  content: '';
}
.db.stop {
  opacity: 0.5;
}
.otherinfo {
  color: blueviolet;
  font-size: 11px;
}
</style>
