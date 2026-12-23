<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue'
import { AgGridVue } from 'ag-grid-vue3'
import { ModuleRegistry } from 'ag-grid-community'
import { InfiniteRowModelModule } from 'ag-grid-community'
import { CellStyleModule } from 'ag-grid-community'
import 'ag-grid-community/styles/ag-theme-alpine.css'
import { apiUrl, DATA_ENDPOINT } from '@/api/config'
import { getStoredToken } from '@/utils/appStorage'

ModuleRegistry.registerModules([InfiniteRowModelModule, CellStyleModule])

const props = defineProps<{
  resultMulti: any[]
  globalError: string
  idconnect: number | null
  dark?: boolean
}>()

const GRID_HEIGHT = 250
const DROPDOWN_MAX_HEIGHT = 400
const DROPDOWN_ITEM_HEIGHT = 28
const selectedIndex = ref(0)
/** Открыт ли dropdown навигации */
const dropdownOpen = ref(false)
/** Раскрыты ли grid'ы для результатов (по индексу, как раньше) */
const expanded = ref<boolean[]>([])
const gridTheme = computed(() => (props.dark ? 'dark' : ''))
const hasResult = computed(() => props.resultMulti.length > 0)
/** Высота dropdown: min(кол-во × 28, 400) — компактно для малых, cap для больших */
const dropdownHeight = computed(() => {
  const count = props.resultMulti.length
  if (count <= 1) return DROPDOWN_ITEM_HEIGHT * 2
  return Math.min(count * DROPDOWN_ITEM_HEIGHT, DROPDOWN_MAX_HEIGHT)
})

const typeNames: Record<number, string> = {
  0: 'NONE',
  1: 'SELECT',
  2: 'INSERT',
  3: 'UPDATE',
  4: 'DELETE',
  5: 'TRANSACTION',
  6: 'ANOTHER',
}

const selectedLabel = computed(() => {
  if (!hasResult.value) return ''
  const item = props.resultMulti[selectedIndex.value]
  const name = typeNames[item?.type] || 'UNKNOWN'
  return `Result ${selectedIndex.value + 1}: ${name}`
})

function makeDataSource(idx: number): any {
  return {
    getRows: (params: any) => {
      if (props.idconnect === null || props.idconnect === undefined) {
        params.successCallback([], 0)
        return
      }
      const item = props.resultMulti[idx]
      const startRow = params.startRow ?? 0
      const endRow = params.endRow ?? 100
      const size = endRow - startRow
      const totalCount = item?.rowscount ?? 0
      ;(async () => {
        try {
          const { default: axios } = await import('axios')
          const token = getStoredToken()
          const res = await axios.get(
            apiUrl(
              `${DATA_ENDPOINT}${props.idconnect}_${idx}` +
                `?filterscount=0&groupscount=0&pagenum=0&pagesize=${size}` +
                `&recordstartindex=${startRow}&recordendindex=${endRow}&_=${Date.now()}`,
            ),
            token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
          )
          const rows = (res.data?.value ?? []).map((r: any) => {
            const itemData: any = {}
            const fields = item?.fields || []
            fields.forEach((f: string, i: number) => {
              itemData[f] = r[i]
            })
            return itemData
          })
          params.successCallback(rows, totalCount)
        } catch {
          params.successCallback([], totalCount)
        }
      })()
    },
  }
}

watch(
  () => props.resultMulti,
  (val) => {
    selectedIndex.value = 0
    expanded.value = val.map(() => false)
  },
)

function selectPrev() {
  if (selectedIndex.value > 0) {
    selectedIndex.value--
    scrollToVisible(selectedIndex.value)
  }
}
function selectNext() {
  if (selectedIndex.value < props.resultMulti.length - 1) {
    selectedIndex.value++
    scrollToVisible(selectedIndex.value)
  }
}
/** Прокрутка списка к выбранному элементу (в DOM, обычный v-for) */
function scrollToVisible(idx: number) {
  nextTick(() => {
    const el = document.querySelector(`[data-result-idx="${idx}"]`)
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  })
}
/** Выбор из dropdown: обновляем индекс + закрываем меню + прокручиваем список */
function selectFromDropdown(idx: number) {
  selectedIndex.value = idx
  dropdownOpen.value = false
  // Прокрутка списка к выбранному индексу
  scrollToVisible(idx)
}
function toggleExpand(idx: number) {
  selectedIndex.value = idx
  expanded.value[idx] = !expanded.value[idx]
}
watch(
  () => props.dark,
  () => {},
)

// Контекстное меню
interface CtxState {
  show: boolean
  x: number
  y: number
  fields: string[]
  checked: Record<string, boolean>
  idx: number
}
const ctxMenu = ref<CtxState>({ show: false, x: 0, y: 0, fields: [], checked: {}, idx: 0 })

function onContextMenu(event: MouseEvent) {
  let fields: string[] = []
  let idx = 0
  if (props.resultMulti.length === 1 && props.resultMulti[0]?.type === 1) {
    fields = props.resultMulti[0].fields || []
    idx = 0
  } else {
    let el = event.target as HTMLElement | null
    while (el && el !== event.currentTarget) {
      if (el.classList.contains('result-item')) {
        idx = Array.from(el.parentElement?.children || []).indexOf(el)
        const item = props.resultMulti[idx]
        if (item?.type === 1) fields = item.fields || []
        break
      }
      el = el.parentElement
    }
  }
  const checked: Record<string, boolean> = {}
  fields.forEach((f) => {
    checked[f] = true
  })
  ctxMenu.value = { show: true, x: event.clientX, y: event.clientY, fields, checked, idx }
}

function closeCtxMenu() {
  ctxMenu.value.show = false
}

function toggleField(field: string) {
  ctxMenu.value.checked[field] = !ctxMenu.value.checked[field]
}

async function exportToExcel() {
  const selected = Object.entries(ctxMenu.value.checked)
    .filter(([, v]) => v)
    .map(([k]) => k)
  const idx = ctxMenu.value.idx
  const idconnect = props.idconnect
  if (idconnect === null) {
    closeCtxMenu()
    return
  }

  try {
    const { default: axios } = await import('axios')
    const token = getStoredToken()
    const res = await axios.get(
      apiUrl(
        `${DATA_ENDPOINT}${idconnect}_${idx}` +
          `?filterscount=0&groupscount=0&pagenum=0&pagesize=10000` +
          `&recordstartindex=0&recordendindex=10000&_=${Date.now()}`,
      ),
      token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
    )
    const rows = res.data?.value ?? []

    const BOM = '\uFEFF'
    const header = selected.join(';') + '\n'
    const body = rows
      .map((r: any) =>
        selected
          .map((_, i: number) => {
            const val = r[i] ?? ''
            return `"${String(val).replace(/"/g, '""')}"`
          })
          .join(';'),
      )
      .join('\n')

    const blob = new Blob([BOM + header + body], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', 'export.csv')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  } catch {
    /* ignore */
  }
  closeCtxMenu()
}

if (typeof window !== 'undefined') {
  window.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      const target = e.target as HTMLElement
      if (!target.closest('.ctx-menu')) ctxMenu.value.show = false
    }
  })
}
</script>

<template>
  <div
    style="height: 100%; width: 100%; display: flex; flex-direction: column; overflow: hidden"
    @contextmenu.prevent="onContextMenu"
  >
    <div v-if="props.globalError" class="error-bar">
      <span style="color: red; font-weight: bold">{{ props.globalError }}</span>
    </div>
    <template v-else>
      <div
        v-if="resultMulti.length === 1 && resultMulti[0]?.type === 1 && !resultMulti[0]?.err"
        class="ag-theme-mode"
        :data-ag-theme-mode="gridTheme"
        style="flex: 1; overflow: hidden"
      >
        <ag-grid-vue
          :key="'grid-0'"
          :columnDefs="
            (resultMulti[0].fields || []).map((f: string) => ({ headerName: f, field: f }))
          "
          :rowModelType="'infinite'"
          :datasource="makeDataSource(0)"
          :cacheBlockSize="100"
          :maxConcurrentDatasourceRequests="1"
          style="height: 100%; width: 100%"
          :defaultColDef="{ resizable: true }"
        />
      </div>
      <div v-else-if="resultMulti.length === 1" class="info-message">
        <span v-if="resultMulti[0]?.err > 0" style="color: red"
          >Error {{ resultMulti[0].err }}: {{ resultMulti[0].msg }}</span
        >
        <span v-else-if="resultMulti[0]?.type === 0">Result: NONE</span>
        <span v-else
          >Result: {{ typeNames[resultMulti[0]?.type] || 'UNKNOWN' }} — Rows affected:
          {{ resultMulti[0]?.rowsaffected ?? 0 }}</span
        >
      </div>
      <template v-else>
        <div
          v-if="resultMulti.length > 1"
          class="result-selector"
          :class="{ 'dark-bar': props.dark }"
        >
          <button
            class="nav-btn"
            :class="{ 'dark-btn': props.dark }"
            @click="selectPrev"
            :disabled="selectedIndex <= 0"
          >
            <svg width="10" height="10" viewBox="0 0 10 10">
              <path
                d="M6.5 1L2.5 5l4 4"
                stroke="currentColor"
                stroke-width="1.5"
                fill="none"
                stroke-linecap="round"
              />
            </svg>
          </button>
          <v-menu v-model="dropdownOpen" :close-on-content-click="false">
            <template #activator="{ props: menuProps }">
              <button
                v-bind="menuProps"
                class="nav-btn dropdown-trigger"
                :class="{ 'dark-btn': props.dark }"
                title="Select result"
              >
                <span class="dropdown-label">{{ selectedLabel }}</span>
                <svg width="10" height="10" viewBox="0 0 10 10">
                  <path d="M1 3.5l4 4 4-4" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" />
                </svg>
              </button>
            </template>
            <v-list density="compact" class="dropdown-list">
              <v-virtual-scroll
                :items="resultMulti || []"
                :item-height="DROPDOWN_ITEM_HEIGHT"
                :height="dropdownHeight"
              >
                <template #default="{ item, index }">
                  <v-list-item
                    density="compact"
                    :active="index === selectedIndex"
                    @click="selectFromDropdown(index)"
                  >
                    <v-list-item-title class="dropdown-item-title">
                      Result {{ index + 1 }}: {{ typeNames[item.type] || 'UNKNOWN'
                      }}<template v-if="item.err > 0"> — Error</template>
                      <template v-else-if="item.type === 1"> ({{ item.rowscount ?? 0 }} rows)</template>
                      <template v-else-if="item.type >= 2"> ({{ item.rowsaffected ?? 0 }})</template>
                    </v-list-item-title>
                  </v-list-item>
                </template>
              </v-virtual-scroll>
            </v-list>
          </v-menu>
          <button
            class="nav-btn"
            :class="{ 'dark-btn': props.dark }"
            @click="selectNext"
            :disabled="selectedIndex >= resultMulti.length - 1"
          >
            <svg width="10" height="10" viewBox="0 0 10 10">
              <path
                d="M3.5 1l4 4-4 4"
                stroke="currentColor"
                stroke-width="1.5"
                fill="none"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </div>
        <div class="result-list" :class="{ 'result-list-dark': props.dark }">
          <div
            v-for="(item, idx) in resultMulti || []"
            :key="idx"
            :data-result-idx="idx"
            class="result-item"
            :class="{ 'result-item-active': idx === selectedIndex, 'result-item-dark': props.dark }"
          >
            <div class="result-header" @click="item.type === 1 && toggleExpand(idx)">
              <span class="result-index">Result {{ idx + 1 }}:</span>
              <span class="result-type" :class="{ 'result-type-error': item.err > 0 }">{{
                typeNames[item.type] || 'UNKNOWN'
              }}</span>
              <span v-if="item.err > 0" class="result-msg"
                >Error {{ item.err }}: {{ item.msg }}</span
              >
              <span v-else-if="item.type === 0" class="result-msg">NONE</span>
              <span v-else-if="item.type >= 2" class="result-msg"
                >Rows affected: {{ item.rowsaffected ?? 0 }}</span
              >
              <span v-if="item.type === 1" class="result-arrow">{{
                expanded[idx] ? '▼' : '▶'
              }}</span>
            </div>
            <div
              v-if="item.type === 1 && expanded[idx]"
              class="ag-theme-mode"
              :data-ag-theme-mode="gridTheme"
              :style="{ height: GRID_HEIGHT + 'px' }"
            >
              <ag-grid-vue
                :key="'grid-' + idx"
                :columnDefs="(item.fields || []).map((f: string) => ({ headerName: f, field: f }))"
                :rowModelType="'infinite'"
                :datasource="makeDataSource(idx)"
                :cacheBlockSize="100"
                :maxConcurrentDatasourceRequests="1"
                style="height: 100%; width: 100%"
                :defaultColDef="{ resizable: true }"
              />
            </div>
          </div>
        </div>
      </template>
    </template>
  </div>

  <div
    v-if="ctxMenu.show"
    class="ctx-menu"
    :class="{ 'dark-btn': props.dark }"
    :style="{ left: ctxMenu.x + 'px', top: ctxMenu.y + 'px' }"
  >
    <div v-for="f in ctxMenu.fields" :key="f" class="ctx-item-row">
      <label class="ctx-label">
        <input type="checkbox" :checked="ctxMenu.checked[f]" @change="toggleField(f)" />
        <span>{{ f }}</span>
      </label>
    </div>
    <div class="ctx-divider"></div>
    <div class="ctx-item" @click="exportToExcel">Export to excel</div>
  </div>
</template>

<style scoped>
.result-selector {
  display: flex;
  align-items: center;
  padding: 4px 8px;
  background: #f5f5f5;
  border-bottom: 1px solid #e0e0e0;
  flex-shrink: 0;
  gap: 8px;
}
.result-selector.dark-bar {
  background: var(--dark-surface);
  border-bottom: 1px solid var(--dark-border);
}
.nav-btn {
  width: 26px;
  height: 26px;
  border-radius: 4px;
  border: 1px solid #d0d0d0;
  background: #fafafa;
  cursor: pointer;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  color: #555;
  transition:
    background 0.15s,
    border-color 0.15s;
}
.nav-btn:hover:not(:disabled) {
  background: #e8e8e8;
  border-color: #bbb;
}
.nav-btn:disabled {
  opacity: 0.25;
  cursor: default;
}
.nav-btn.dark-btn {
  background: var(--dark-control);
  border-color: var(--dark-border);
  color: var(--dark-text);
}
.nav-btn.dark-btn:hover:not(:disabled) {
  background: var(--dark-surface);
  border-color: var(--dark-border);
}
.result-label {
  font-size: 13px;
  color: #326690;
  font-weight: 500;
  min-width: 150px;
  user-select: none;
}
.dropdown-trigger {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 160px;
  padding: 0 8px;
}
.dropdown-label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  font-weight: 500;
}
.dropdown-list {
  /* v-list имеет overflow-y:auto по умолчанию — глушим, чтобы не было 2-го бара.
     Высотой управляет VVirtualScroll (dropdownHeight, cap 400px) */
  max-height: 400px;
  overflow: hidden !important;
  padding: 0;
}
.dropdown-list :deep(.v-list__overflow) {
  overflow: hidden;
}
.dropdown-item-title {
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dark-text {
  color: var(--dark-accent) !important;
}
.error-bar {
  padding: 8px 12px;
  border-bottom: 1px solid #e0e0e0;
  display: flex;
  align-items: center;
  flex-shrink: 0;
}
.no-data {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #999;
  font-size: 13px;
}
.result-list {
  flex: 1;
  overflow-y: auto;
}
.result-list-dark {
  background: var(--dark-bg);
}
.result-list-dark .result-index,
.result-list-dark .result-msg {
  color: var(--dark-text);
}
.result-list-dark .result-arrow {
  color: var(--dark-text-muted);
}
.result-list-dark .result-header:hover {
  background: var(--dark-hover);
}
.result-item {
  border-bottom: 1px solid #eee;
}
.result-item:hover {
  background: rgba(50, 102, 144, 0.04);
}
.result-item-dark {
  border-bottom: 1px solid var(--dark-border);
}
.result-item-active {
  background: rgba(50, 102, 144, 0.08);
}
.result-header {
  display: flex;
  align-items: center;
  padding: 6px 12px;
  cursor: pointer;
  gap: 8px;
  font-size: 13px;
}
.result-header:hover {
  background: rgba(50, 102, 144, 0.04);
}
.result-index {
  color: #555;
  font-weight: 500;
}
.result-type {
  color: #326690;
  font-weight: 500;
}
.result-type-error {
  color: red;
}
.result-msg {
  color: #666;
  margin-left: 4px;
}
.result-arrow {
  margin-left: auto;
  color: #999;
  font-size: 11px;
}
.info-message {
  padding: 12px;
  font-size: 13px;
  color: #555;
}
.ctx-menu {
  position: fixed;
  background: white;
  border: 1px solid #ccc;
  border-radius: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  padding: 4px 0;
  min-width: 160px;
  z-index: 1000;
}
.ctx-item-row {
  padding: 2px 12px;
}
.ctx-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #555;
  cursor: pointer;
  white-space: nowrap;
}
.ctx-divider {
  height: 1px;
  background: #e0e0e0;
  margin: 4px 0;
}
.ctx-item {
  padding: 6px 16px;
  cursor: pointer;
  font-size: 13px;
  color: #555;
  white-space: nowrap;
}
.ctx-item:hover {
  background: rgba(127, 127, 127, 0.75);
  color: white;
}
/* Тёмная тема контекстного меню (GitHub Dark) */
.ctx-menu.dark-btn {
  background: var(--dark-surface);
  border: 1px solid var(--dark-border);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
}
.ctx-menu.dark-btn .ctx-item-row {
  color: var(--dark-text);
}
.ctx-menu.dark-btn .ctx-label {
  color: var(--dark-text);
}
.ctx-menu.dark-btn .ctx-divider {
  background: var(--dark-border);
}
.ctx-menu.dark-btn .ctx-item {
  color: var(--dark-text);
}
.ctx-menu.dark-btn .ctx-item:hover {
  background: var(--dark-hover);
  color: var(--dark-text);
}
</style>
