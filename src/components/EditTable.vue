<template>
  <div class="edit-table" style="height: 100%; overflow: auto">
    <h4 class="pl-3 pt-3">{{ tab.table ? 'Edit' : 'Create' }} table</h4>
    <div class="px-3 pb-3">
      <p class="mb-1">Table name:</p>
      <v-text-field
        v-model="nameTbl"
        :disabled="!!tab.table"
        :rules="[rulesName.required]"
        density="compact"
        variant="outlined"
        hide-details
        class="mb-3"
      />

      <table class="edit-table-grid" style="width: 100%">
        <thead>
          <tr>
            <th class="cell-hdr">Name</th>
            <th class="cell-hdr">Type</th>
            <th class="cell-hdr">PK</th>
            <th class="cell-hdr">FK</th>
            <th class="cell-hdr">FK table</th>
            <th class="cell-hdr">Identity</th>
            <th class="cell-hdr">NOT NULL</th>
            <th class="cell-hdr"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, ix) in items" :key="ix">
            <td class="cell">
              <v-text-field
                v-model="item.name"
                :rules="[rulesName.required]"
                density="compact"
                variant="outlined"
                hide-details
                class="cell-field"
              />
            </td>
            <td class="cell" style="min-width: 170px">
              <v-combobox
                v-model="item.type"
                :items="typesArr"
                density="compact"
                variant="outlined"
                hide-details
                class="cell-field"
              />
            </td>
            <td class="cell">
              <v-checkbox
                v-model="item.pk"
                :disabled="checkPk(ix)"
                hide-details
                density="compact"
                @click="onPkClick(ix)"
              />
            </td>
            <td class="cell">
              <v-checkbox v-model="item.fk" :disabled="checkFk(ix)" hide-details density="compact" />
            </td>
            <td class="cell" style="min-width: 140px">
              <v-combobox
                v-model="item.linktable"
                :items="tablesArr"
                :disabled="!item.fk"
                :filter="comboboxFilter"
                density="compact"
                variant="outlined"
                hide-details
                class="cell-field"
              />
            </td>
            <td class="cell">
              <v-checkbox
                :model-value="item.identity.bool"
                :disabled="checkIdnt(ix)"
                hide-details
                density="compact"
                @click.prevent.stop="onIdentityClick(ix, item.identity.bool)"
              />
            </td>
            <td class="cell">
              <v-checkbox v-model="item.nullable" :disabled="checkPkNull(ix)" hide-details density="compact" />
            </td>
            <td class="cell">
              <v-btn variant="text" icon size="small" color="error" @click="delRow(ix)">
                <v-icon>mdi-close</v-icon>
              </v-btn>
            </td>
          </tr>
        </tbody>
      </table>

      <v-btn variant="text" color="primary" class="mt-2" @click="addRow">
        <v-icon>mdi-plus</v-icon> Add column
      </v-btn>

      <div class="d-flex mt-3 gap-2">
        <v-btn color="primary" :loading="saving" @click="saveTable">Save</v-btn>
        <v-btn variant="outlined" @click="cancelEdit">Cancel</v-btn>
      </div>

      <v-alert v-if="errorMsg" type="error" density="compact" class="mt-2">{{ errorMsg }}</v-alert>
    </div>

    <!-- Identity диалог -->
    <v-dialog v-model="identityDialog.show" max-width="360">
      <v-card>
        <v-card-title>Identity</v-card-title>
        <v-card-text>
          <p class="mb-2">Increment</p>
          <v-text-field
            v-model.number="identityDialog.increment"
            type="number"
            :error="identityInvalid"
            density="compact"
            variant="outlined"
            hide-details
          />
          <p class="mt-4 mb-2">Seed</p>
          <v-text-field
            v-model.number="identityDialog.seed"
            type="number"
            :error="identityInvalid"
            density="compact"
            variant="outlined"
            hide-details
          />
          <p v-if="identityInvalid" class="text-error mt-2 mb-0" style="font-size: 12px">
            Minimum allowed value for Seed and Increment is 1
          </p>
        </v-card-text>
        <v-card-actions>
          <v-btn @click="cancelIdentity">Cancel</v-btn>
          <v-btn color="primary" :disabled="identityInvalid" @click="saveIdentity">OK</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useAppStore } from '@/stores/app'
import { TYPES_ARR, isNameValid, typePrecision, type ServerField } from '@/utils/tableTypes'

const props = defineProps<{
  tab: {
    db?: { port: number; dbname: string; dbpath: string }
    table?: string | null
  }
}>()

const store = useAppStore()

interface ColumnRow {
  name: string
  type: string
  pk: boolean
  fk: boolean
  linktable: string
  identity: { bool: boolean; seed: number; increment: number }
  nullable: boolean
}

const rulesName = { required: (v: string) => !!v || 'Required' }

const nameTbl = ref<string>('')
const items = ref<ColumnRow[]>([])
const saving = ref(false)
const errorMsg = ref('')
const typesArr = TYPES_ARR

const tablesArr = ref<string[]>([])
/** Оригинальные поля (для edit mode — diff по имени) */
let originalFields: ServerField[] = []
const isEditMode = () => !!props.tab.table

// Identity диалог
const identityDialog = ref<{ show: boolean; ix: number; seed: number; increment: number }>({
  show: false,
  ix: -1,
  seed: 0,
  increment: 0,
})
const identityInvalid = computed(
  () =>
    !identityDialog.value.seed ||
    !identityDialog.value.increment ||
    identityDialog.value.seed <= 0 ||
    identityDialog.value.increment <= 0 ||
    isNaN(identityDialog.value.seed) ||
    isNaN(identityDialog.value.increment),
)

function newRow(): ColumnRow {
  return {
    name: '',
    type: 'int',
    pk: false,
    fk: false,
    linktable: '',
    // 0 = пустое значение по умолчанию; пользователь вводит >= 1 в диалоге
    identity: { bool: false, seed: 0, increment: 0 },
    nullable: false,
  }
}

function addRow() {
  items.value.push(newRow())
}

function delRow(ix: number) {
  items.value.splice(ix, 1)
}

function checkPk(ix: number): boolean {
  const pkIx = items.value.findIndex((i) => i.pk)
  if (pkIx === -1) return false
  if (pkIx === ix) return false
  return true
}

function checkFk(ix: number): boolean {
  const pkIx = items.value.findIndex((i) => i.pk)
  if (pkIx === -1) return false
  if (pkIx === ix) return true
  return false
}

function checkPkNull(ix: number): boolean {
  const pkIx = items.value.findIndex((i) => i.pk)
  return pkIx === ix
}

/** Клик по PK: если включаем — снимаем FK, очищаем FK table, ставим NOT NULL */
function onPkClick(ix: number) {
  const item = items.value[ix]
  if (!item) return
  // v-model переключит pk после click; здесь обрабатываем момент включения
  if (!item.pk) {
    if (item.fk) {
      item.fk = false
      item.linktable = ''
    }
    item.nullable = true
  }
}

/** Identity доступен только для int/bigint, и только одна колонка */
function checkIdnt(ix: number): boolean {
  const item = items.value[ix]
  if (!item) return true
  if (item.type !== 'int' && item.type !== 'bigint') return true
  const idntIx = items.value.findIndex((i) => i.identity.bool)
  if (idntIx === -1) return false
  return idntIx !== ix
}

/** Фильтр combobox FK table: подстрока в названии таблицы (регистронезависимо) */
function comboboxFilter(item: any, query: string): boolean {
  const name = typeof item === 'string' ? item : item?.title || item?.name || ''
  return name.toLowerCase().includes((query || '').toLowerCase())
}

/** Клик по чекбоксу Identity: включение открывает диалог, снятие — просто false */
function onIdentityClick(ix: number, current: boolean) {
  const item = items.value[ix]
  if (!item) return
  if (current) {
    // Снимаем — просто выключаем
    item.identity.bool = false
    return
  }
  // Включаем — показываем диалог с текущими значениями (0 в create, серверные в edit)
  identityDialog.value = {
    show: true,
    ix,
    seed: item.identity.seed,
    increment: item.identity.increment,
  }
}

function saveIdentity() {
  if (identityInvalid.value) return
  const item = items.value[identityDialog.value.ix]
  if (item) {
    item.identity.bool = true
    item.identity.seed = identityDialog.value.seed
    item.identity.increment = identityDialog.value.increment
    item.nullable = true
  }
  identityDialog.value.show = false
}

function cancelIdentity() {
  identityDialog.value.show = false
  // bool остаётся false, ничего не меняем
}

function cancelEdit() {
  // Закрываем вкладку
  const tab = store.tabs.find((t) => t.active)
  if (tab) store.closeTab(tab.id)
}

function buildCreateSql(): string | null {
  if (!isNameValid(nameTbl.value)) {
    errorMsg.value = 'Enter valid table name'
    return null
  }
  const countRowversion = items.value.filter((i) => i.type === 'rowversion').length
  if (countRowversion > 1) {
    errorMsg.value = 'Only one rowversion column is allowed per table'
    return null
  }
  const countIdentity = items.value.filter((i) => i.identity.bool).length
  if (countIdentity > 1) {
    errorMsg.value = 'Only one identity column is allowed per table'
    return null
  }
  for (const e of items.value) {
    if (!isNameValid(e.name)) {
      errorMsg.value = 'Enter valid column name'
      return null
    }
    if (!e.type) {
      errorMsg.value = 'Enter column type'
      return null
    }
    if (e.fk && !e.linktable) {
      errorMsg.value = 'Enter FK table'
      return null
    }
    if (e.fk && e.linktable && !tablesArr.value.includes(e.linktable)) {
      errorMsg.value = `Table ${e.linktable} does not exist. Create it before ${nameTbl.value} or remove the FK.`
      return null
    }
    if (e.identity.bool && e.type !== 'int' && e.type !== 'bigint') {
      errorMsg.value = 'The data type of the "Identity" column does not belong to the "INT" or "BIGINT" types'
      return null
    }
  }
  const cols = items.value.map((e) => {
    let cmd = `[${e.name}] ${e.type}`
    if (e.identity.bool) cmd += ` IDENTITY(${e.identity.seed},${e.identity.increment})`
    if (e.pk) cmd += ' PRIMARY KEY'
    if (e.nullable) cmd += ' NOT NULL'
    if (e.fk) cmd += ` , FOREIGN KEY([${e.name}]) REFERENCES ${e.linktable}`
    return cmd
  })
  return `CREATE TABLE [${nameTbl.value}] (${cols.join(',')})`
}

/** Построить SQL ALTER TABLE для edit mode (diff по имени колонки) */
function buildAlterSql(): string | null {
  // Валидация как при create
  const countRowversion = items.value.filter((i) => i.type === 'rowversion').length
  if (countRowversion > 1) {
    errorMsg.value = 'Only one rowversion column is allowed per table'
    return null
  }
  const countIdentity = items.value.filter((i) => i.identity.bool).length
  if (countIdentity > 1) {
    errorMsg.value = 'Only one identity column is allowed per table'
    return null
  }
  for (const e of items.value) {
    if (!isNameValid(e.name)) {
      errorMsg.value = 'Enter valid column name'
      return null
    }
    if (!e.type) {
      errorMsg.value = 'Enter column type'
      return null
    }
    if (e.fk && !e.linktable) {
      errorMsg.value = 'Enter FK table'
      return null
    }
    if (e.fk && e.linktable && !tablesArr.value.includes(e.linktable)) {
      errorMsg.value = `Table ${e.linktable} does not exist. Create it before ${nameTbl.value} or remove the FK.`
      return null
    }
    if (e.identity.bool && e.type !== 'int' && e.type !== 'bigint') {
      errorMsg.value = 'The data type of the "Identity" column does not belong to the "INT" or "BIGINT" types'
      return null
    }
  }

  const newNames = items.value.map((i) => i.name)
  const oldNames = originalFields.map((f) => f.name)

  // Удалённые: были в original, нет в новых
  const drop = oldNames.filter((n) => !newNames.includes(n))
  // Добавленные: есть в новых, не было в original
  const add = items.value.filter((i) => !oldNames.includes(i.name))
  // Изменённые: есть в original и в новых, но атрибуты отличаются
  const alter: { oldName: string; row: ColumnRow }[] = []
  for (const row of items.value) {
    if (!oldNames.includes(row.name)) continue
    const orig = originalFields.find((f) => f.name === row.name)
    if (!orig) continue
    const oldType = typePrecision(orig).replace(/[ \t]/g, '')
    const newType = row.type.replace(/[ \t]/g, '')
    const differs =
      newType !== oldType ||
      (orig.subtype === 1) !== row.pk ||
      (orig.subtype === 2) !== row.fk ||
      (orig.linktable || '') !== row.linktable ||
      !!orig.increment !== row.identity.bool ||
      (orig.nullable === 0 ? false : true) !== row.nullable
    if (differs) alter.push({ oldName: orig.name, row })
  }

  const parts: string[] = []
  if (drop.length > 0) parts.push('DROP COLUMN ' + drop.join(', '))
  if (add.length > 0) {
    const cols = add.map((e) => {
      let cmd = `[${e.name}] ${e.type}`
      if (e.identity.bool) cmd += ` IDENTITY(${e.identity.seed},${e.identity.increment})`
      if (e.pk) cmd += ' PRIMARY KEY'
      if (e.nullable) cmd += ' NOT NULL'
      if (e.fk) cmd += ` , FOREIGN KEY([${e.name}]) REFERENCES ${e.linktable}`
      return cmd
    })
    parts.push('ADD COLUMN ' + cols.join(', '))
  }
  if (alter.length > 0) {
    const cols = alter.map(({ oldName, row: e }) => {
      let cmd = `${oldName} ${e.type}`
      if (e.identity.bool) cmd += ` IDENTITY(${e.identity.seed},${e.identity.increment})`
      if (e.pk) cmd += ' PRIMARY KEY'
      if (e.nullable) cmd += ' NOT NULL'
      if (e.fk) cmd += ` , FOREIGN KEY([${e.name}]) REFERENCES ${e.linktable}`
      return cmd
    })
    parts.push('ALTER COLUMN ' + cols.join(', '))
  }

  if (parts.length === 0) {
    errorMsg.value = 'No changes'
    return null
  }
  return `ALTER TABLE ${nameTbl.value} ` + parts.join(', ')
}

async function saveTable() {
  errorMsg.value = ''
  if (!props.tab.db) {
    errorMsg.value = 'No database selected'
    return
  }
  const sql = isEditMode() ? buildAlterSql() : buildCreateSql()
  if (!sql) return
  saving.value = true
  try {
    const err = await store.executeDdl(sql, props.tab.db.port)
    if (err) {
      errorMsg.value = err
      return
    }
    store.showSnackbar(isEditMode() ? `Table ${nameTbl.value} saved` : `Table ${nameTbl.value} created`)
    // Обновляем схему и закрываем вкладку
    await store.loadDbTables(props.tab.db.port)
    const tab = store.tabs.find((t) => t.active)
    if (tab) store.closeTab(tab.id)
  } finally {
    saving.value = false
  }
}

// Если тип колонки с identity сменили с int/bigint на другой — сбрасываем identity
watch(
  () => items.value.map((i) => ({ name: i.name, type: i.type, idn: i.identity.bool })),
  (rows) => {
    for (const r of rows) {
      const item = items.value.find((i) => i.name === r.name)
      if (item && r.idn && item.type !== 'int' && item.type !== 'bigint') {
        item.identity.bool = false
      }
    }
  },
)

onMounted(() => {
  if (!props.tab.db) return
  // Список таблиц для FK
  const rawTables = store.rawTablesByPort[props.tab.db.port] || []
  tablesArr.value = rawTables.map((t: any) => t.tablename)

  if (props.tab.table) {
    // Edit mode: грузим существующие поля
    const raw = rawTables.find((t: any) => t.tablename === props.tab.table)
    nameTbl.value = props.tab.table
    if (raw && raw.fields) {
      originalFields = raw.fields as ServerField[]
      items.value = originalFields.map((f) => ({
        name: f.name,
        type: typePrecision(f),
        pk: f.subtype === 1,
        fk: f.subtype === 2,
        linktable: f.linktable || '',
        identity: { bool: !!f.increment, seed: f.seed || 1, increment: f.increment || 1 },
        nullable: f.nullable === 0 ? false : true,
      }))
    }
  } else {
    // Create mode: одна пустая строка
    items.value = [newRow()]
  }
})
</script>

<style scoped>
.cell-hdr {
  font-size: 12px;
  font-weight: 600;
  padding: 6px 8px;
  text-align: left;
  /* без border-bottom — разделителя между заголовками и строками нет */
}
.cell {
  padding: 2px 6px;
  /* без border-bottom — между строками нет разделителей */
}
/* Поля Name/Type/FK table — белый фон (светлая тема) */
.cell-field {
  background-color: white;
}
.cell-field :deep(.v-field__field) {
  background-color: white;
}
.v-theme--dark .cell-field,
.v-theme--dark .cell-field :deep(.v-field__field) {
  background-color: var(--dark-surface);
}
</style>
