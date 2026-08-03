<template>
  <div class="edit-index" style="height: 100%; overflow: auto">
    <h4 class="pl-3 pt-3">Create index</h4>
    <div class="px-3 pb-3">
      <p class="mb-1">Index name:</p>
      <v-text-field
        v-model="name"
        :rules="[rulesName.required]"
        density="compact"
        variant="outlined"
        hide-details
        class="mb-3"
      />

      <p class="mb-1">Columns:</p>
      <div v-for="(col, ix) in columns" :key="ix" class="d-flex align-center mb-2 gap-2">
        <v-combobox
          v-model="col.name"
          :items="availableFields(ix)"
          density="compact"
          variant="outlined"
          hide-details
          class="flex-grow-1"
        />
        <v-btn variant="text" icon size="small" color="error" @click="columns.splice(ix, 1)">
          <v-icon>mdi-close</v-icon>
        </v-btn>
      </div>

      <v-btn
        v-if="columns.length < maxColumnsLength"
        variant="text"
        color="primary"
        class="mt-2"
        @click="columns.push({ name: '' })"
      >
        <v-icon>mdi-plus</v-icon> Add column
      </v-btn>

      <div class="d-flex mt-3 gap-2">
        <v-btn color="primary" :loading="saving" @click="createIndex">Save</v-btn>
        <v-btn variant="outlined" @click="cancelEdit">Cancel</v-btn>
      </div>

      <v-alert v-if="errorMsg" type="error" density="compact" class="mt-2">{{ errorMsg }}</v-alert>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useAppStore } from '@/stores/app'
import type { ServerField } from '@/utils/tableTypes'

const props = defineProps<{
  tab: {
    db?: { port: number; dbname: string; dbpath: string }
    table?: string | null
  }
}>()

const store = useAppStore()

const rulesName = { required: (v: string) => !!v || 'Required' }

const name = ref<string>('')
const columns = ref<{ name: string }[]>([{ name: '' }])
const saving = ref(false)
const errorMsg = ref('')

/** Поля таблицы (только обычные, subtype === 0) */
let tableFields: ServerField[] = []

const maxColumnsLength = ref(0)

/** Доступные поля: обычные + ещё не выбранные (кроме текущей строки) */
function availableFields(ix: number) {
  const selected = columns.value.map((c) => c.name).filter((n) => n)
  return tableFields
    .filter((f) => !selected.includes(f.name) || columns.value[ix]?.name === f.name)
    .map((f) => f.name)
}

function cancelEdit() {
  const tab = store.tabs.find((t) => t.active)
  if (tab) store.closeTab(tab.id)
}

async function createIndex() {
  errorMsg.value = ''
  if (!name.value.trim()) {
    errorMsg.value = 'Enter index name'
    return
  }
  const cols = columns.value.map((c) => c.name).filter((n) => n)
  if (cols.length === 0) {
    errorMsg.value = 'Enter at least one column'
    return
  }
  if (!props.tab.db) {
    errorMsg.value = 'No database selected'
    return
  }
  saving.value = true
  try {
    const sql = `CREATE INDEX [${name.value.trim()}] ON [${props.tab.table}] (${cols.join(',')})`
    const err = await store.executeDdl(sql, props.tab.db.port)
    if (err) {
      errorMsg.value = err
      return
    }
    store.showSnackbar(`Index ${name.value.trim()} created`)
    await store.loadDbTables(props.tab.db.port)
    const tab = store.tabs.find((t) => t.active)
    if (tab) store.closeTab(tab.id)
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  if (!props.tab.db || !props.tab.table) return
  const rawTables = store.rawTablesByPort[props.tab.db.port] || []
  const raw = rawTables.find((t: any) => t.tablename === props.tab.table)
  if (raw && raw.fields) {
    tableFields = (raw.fields as ServerField[]).filter((f) => f.subtype === 0)
    maxColumnsLength.value = Math.min(tableFields.length, 10)
  }
})
</script>
