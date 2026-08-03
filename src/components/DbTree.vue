<template>
  <div class="db-tree" :class="{ 'dark-theme': store.dark }">
    <div ref="viewportRef" class="scroller" @scroll="onScroll">
      <!-- Контейнер для элементов с отступом сверху -->
      <div :style="{ paddingTop: topPadding + 'px' }">
        <div
          v-for="item in visibleItems"
          :key="item.id"
          :class="['treerow', item.node.type, { choseEl: item.node.choseEl }]"
          :style="{ paddingLeft: 14 + item.depth * 13 + 'px' }"
          @click="onClick(item.node)"
          @contextmenu.prevent="onContextMenu($event, item.node)"
        >
          <span :class="itemClass(item.node)">{{ item.node.name }}</span>
          <span v-if="item.node.type === 'lvl2' && item.node.childs">
            ({{ item.node.childs.length }})
          </span>
          <span v-if="item.node.type === 'lvl4' && item.node.name === 'Columns'">
            ({{ item.node.expandedY ? item.node.expandedY - 1 : 0 }})
          </span>
          <span
            v-if="item.node.type === 'lvl4' && item.node.name === 'Indices' && item.node.childs"
          >
            ({{ item.node.childs.length }})
          </span>
          <span v-if="item.node.type === 'lvl5' && item.node.fld" class="otherinfo">
            {{ typePrecision(item.node.fld) }}
          </span>
        </div>
      </div>
    </div>

    <div v-if="flatList.length === 0" class="tree-empty">No databases</div>

    <v-menu v-model="showMenu" :position-x="menuX" :position-y="menuY" absolute>
      <v-list density="compact">
        <v-list-item v-for="(item, i) in menuItems" :key="i" @click="onMenuItemClick(item)">
          <v-list-item-title>{{ item }}</v-list-item-title>
        </v-list-item>
      </v-list>
    </v-menu>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, shallowRef, triggerRef, watch, onMounted, onBeforeUnmount } from 'vue'
import { useAppStore } from '@/stores/app'
import type { MenuNode } from '@/types'

const store = useAppStore()

const ITEM_HEIGHT = 20
const BUFFER = 5 // небольшой буфер снизу для плавности

// ============================================================
// Плоский список из дерева
// ============================================================

interface FlatItem {
  id: string
  node: MenuNode
  depth: number
}

function buildFlatList(): FlatItem[] {
  console.time('buildFlatList')
  const result: FlatItem[] = []
  let counter = 0

  function walk(nodes: MenuNode[], depth: number) {
    // console.log(3)
    for (const node of nodes) {
      result.push({ id: node.id || `node-${counter++}`, node, depth })
      if (node.expanded && node.childs && node.childs.length > 0) {
        walk(node.childs, depth + 1)
      }
    }
  }

  walk(store.menuList, 0)
  console.timeEnd('buildFlatList')
  return result
}

const flatList = shallowRef<FlatItem[]>(buildFlatList())

function rebuildFlatList() {
  console.time('rebuildFlatList')
  flatList.value = buildFlatList()
  console.timeEnd('rebuildFlatList')
}

watch(
  () => store.menuList,
  () => {
    console.log('[DbTree] menuList changed')
    rebuildFlatList()
  },
  { deep: true },
)

// ============================================================
// Виртуальный скролл
// ============================================================

const viewportRef = ref<HTMLElement | null>(null)

/** Высота контейнера */
const containerHeight = ref(400)
/** Текущая позиция скролла */
const scrollTop = ref(0)

/** Общая высота всего списка */
const totalHeight = computed(() => flatList.value.length * ITEM_HEIGHT)

/** Какая строка первая видимая */
const itemShowBegin = computed(() => Math.floor(scrollTop.value / ITEM_HEIGHT))

/** Сколько строк помещается в контейнере */
const itemShowEnd = computed(() => Math.ceil(containerHeight.value / ITEM_HEIGHT) + BUFFER)

/** Отступ сверху для позиционирования */
const topPadding = computed(() => itemShowBegin.value * ITEM_HEIGHT)

/** Видимые элементы */
const visibleItems = computed(() => {
  const start = itemShowBegin.value
  const end = Math.min(start + itemShowEnd.value, flatList.value.length)
  return flatList.value.slice(start, end)
})

/** Скролл контейнера не должен превышать общую высоту */
const maxScroll = computed(() => Math.max(0, totalHeight.value - containerHeight.value))

function onScroll() {
  if (viewportRef.value) {
    scrollTop.value = viewportRef.value.scrollTop
  }
}

function updateContainerHeight() {
  if (viewportRef.value) {
    containerHeight.value = viewportRef.value.clientHeight
  }
}

onMounted(() => {
  updateContainerHeight()
  window.addEventListener('resize', updateContainerHeight)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateContainerHeight)
})

// ============================================================
// Вспомогательные функции
// ============================================================

function itemClass(node: MenuNode): string {
  const parts: string[] = ['db']
  const noExpand = (node.type === 'lvl5' && node.fld) || node.type === 'lvl6'
  if (!noExpand) parts.push(node.expanded ? 'expanded' : 'collapsed')
  if (node.type === 'lvl1' && !node.run) parts.push('stopped')
  return parts.join(' ')
}

const typemap: Record<string, string> = {
  '1-0': 'varchar',
  '1-1': 'varchar',
  '1-2': 'varchar',
  '2-0': 'int',
  '2-1': 'int',
  '2-2': 'int',
  '3-0': 'bigint',
  '3-1': 'bigint',
  '3-2': 'bigint',
  '4-0': 'double',
  '4-1': 'double',
  '4-2': 'double',
  '5-0': 'datetime',
  '5-1': 'datetime',
  '5-2': 'datetime',
  '6-0': 'bit',
  '7-0': 'date',
  '7-1': 'date',
  '7-2': 'date',
  '9-0': 'varbinary',
  '9-1': 'binary',
  '9-2': 'varbinary',
  '10-0': 'nvarchar',
  '10-1': 'nchar',
  '10-2': 'nvarchar',
  '11-0': 'rowversion',
  '11-1': 'rowversion',
  '11-2': 'rowversion',
  '12-0': 'decimal',
  '12-1': 'decimal',
  '12-2': 'decimal',
}

function typePrecision(fld: any): string {
  if (!fld) return ''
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

// ============================================================
// Клик
// ============================================================

function onClick(node: MenuNode) {
  if (node.type === 'lvl6') return
  if (node.type === 'lvl1') {
    if (!node.run) return
    if (!node.childs || node.childs.length === 0) {
      if (node.port) store.loadDbTables(node.port)
    }
    node.expanded = !node.expanded
    // Форсируем обновление flatList
    rebuildFlatList()
    return
  }
  node.expanded = !node.expanded
  rebuildFlatList()
}

// ============================================================
// Контекстное меню
// ============================================================

const showMenu = ref(false)
const menuX = ref(0)
const menuY = ref(0)
const menuItems = ref<string[]>([])
const contextNode = ref<MenuNode | null>(null)

function onContextMenu(event: MouseEvent, node: MenuNode) {
  contextNode.value = node
  switch (node.type) {
    case 'lvl1':
      menuItems.value = ['Refresh', 'Stop', 'Start', 'Backup', 'Restore', 'Delete', 'Database info']
      if (node.run) menuItems.value = menuItems.value.filter((i) => i !== 'Start')
      else menuItems.value = menuItems.value.filter((i) => i !== 'Stop')
      break
    case 'lvl2':
      menuItems.value = ['Create']
      break
    case 'lvl3':
      menuItems.value = ['Select top 1000', 'Modify structure', 'Create table', 'Delete']
      break
    case 'lvl4':
      if (node.name === 'Indices') menuItems.value = ['Create']
      else return
      break
    case 'lvl5':
      if (node.parentType === 'lvl4') menuItems.value = ['Delete']
      else return
      break
    default:
      return
  }
  menuX.value = event.clientX
  menuY.value = event.clientY
  showMenu.value = false
  setTimeout(() => {
    showMenu.value = true
  })
}

function onMenuItemClick(item: string) {
  showMenu.value = false
  console.log(`[DbTree] Menu click: ${item}`, contextNode.value)
}
</script>

<style>
.db-tree {
  height: 100%;
  position: relative;
}
.db-tree.dark-theme {
  background-color: var(--dark-bg);
}

.scroller {
  position: relative;
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
}
.scroller::-webkit-scrollbar {
  width: 6px;
}
.scroller::-webkit-scrollbar-thumb {
  background: #ccc;
  border-radius: 3px;
}

.tree-empty {
  padding: 8px;
  color: #999;
  font-size: 13px;
}

.treerow {
  white-space: nowrap;
  cursor: pointer;
  height: 20px;
  line-height: 20px;
  font-size: 13px;
  color: #555;
  overflow: hidden;
  text-overflow: ellipsis;
}
.treerow:hover {
  background-color: rgba(127, 127, 127, 0.75);
  color: #fff;
}
.treerow.choseEl {
  background-color: rgba(127, 127, 127, 0.75);
  color: #fff;
}
.dark-theme .treerow {
  color: #ccc;
}
.dark-theme .treerow:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.db {
  font-size: 13px;
}
.db.collapsed::before {
  content: '+';
  display: inline-block;
  font-style: normal;
  font-size: 15px;
  font-weight: 900;
  color: #326690;
  margin-right: 5px;
  width: 8px;
}
.db.expanded::before {
  content: '-';
  display: inline-block;
  font-style: normal;
  font-size: 15px;
  font-weight: 900;
  color: #326690;
  margin-right: 5px;
  width: 8px;
}
.db.stopped::before {
  content: '';
}
.dark-theme .db.collapsed::before,
.dark-theme .db.expanded::before {
  color: #5a9bd5;
}
.otherinfo {
  color: blueviolet;
  font-size: 11px;
}
</style>
