<template>
  <v-app :theme="store.dark ? 'dark' : 'light'" style="height: 100vh; overflow: hidden">
    <div class="v-system-bar" :class="{ 'dark-bar': store.dark }">
      <v-menu>
        <template #activator="{ props }">
          <v-btn v-bind="props" variant="text" size="small" class="menubaritem">Database</v-btn>
        </template>
        <v-list density="compact">
          <v-list-item @click="store.openCreateDbDialog()"
            ><v-list-item-title>Create database</v-list-item-title></v-list-item
          >
          <v-list-item @click="store.openOpenDbDialog()"
            ><v-list-item-title>Open database</v-list-item-title></v-list-item
          >
          <v-divider />
          <v-list-item
            @click="store.activeDb?.port && store.loadDbTables(store.activeDb.port)"
            :disabled="!store.activeDb"
            ><v-list-item-title>Refresh</v-list-item-title></v-list-item
          >
          <v-list-item
            @click="store.activeDb?.port && store.stopDb(store.activeDb.port)"
            :disabled="!store.activeDb"
            ><v-list-item-title>Stop</v-list-item-title></v-list-item
          >
          <v-list-item
            @click="store.activeDb?.port && store.startDb(store.activeDb.port)"
            :disabled="!store.activeDb"
            ><v-list-item-title>Start</v-list-item-title></v-list-item
          >
          <v-divider />
          <v-list-item
            @click="store.activeDb && store.openBackupDialog(store.activeDb)"
            :disabled="!store.activeDb"
            ><v-list-item-title>Backup</v-list-item-title></v-list-item
          >
          <v-list-item
            @click="store.activeDb && store.openRestoreDialog(store.activeDb)"
            :disabled="!store.activeDb"
            ><v-list-item-title>Restore</v-list-item-title></v-list-item
          >
          <v-list-item
            @click="store.activeDb && store.confirmDeleteDb(store.activeDb)"
            :disabled="!store.activeDb"
            ><v-list-item-title>Delete</v-list-item-title></v-list-item
          >
        </v-list>
      </v-menu>
      <v-menu>
        <template #activator="{ props }">
          <v-btn v-bind="props" variant="text" size="small" class="menubaritem">Query</v-btn>
        </template>
        <v-list density="compact">
          <v-list-item @click="store.createTab()"
            ><v-list-item-title>New query</v-list-item-title></v-list-item
          >
          <v-list-item @click="store.activeTab && store.closeTab(store.activeTab.id)"
            ><v-list-item-title>Close query</v-list-item-title></v-list-item
          >
          <v-divider />
          <v-list-item @click="openFileInput()"
            ><v-list-item-title>Open</v-list-item-title></v-list-item
          >
          <v-list-item @click="store.saveActiveTab()"
            ><v-list-item-title>Save</v-list-item-title></v-list-item
          >
        </v-list>
      </v-menu>
      <v-menu>
        <template #activator="{ props }">
          <v-btn v-bind="props" variant="text" size="small" class="menubaritem">Help</v-btn>
        </template>
        <v-list density="compact">
          <v-list-item @click="store.toggleDarkTheme">
            <v-list-item-title>Dark</v-list-item-title>
          </v-list-item>
          <v-list-item
            @click="store.activeDb && store.openInfoDialog(store.activeDb)"
            :disabled="!store.activeDb"
            ><v-list-item-title>Info</v-list-item-title></v-list-item
          >
          <v-list-item @click="store.openContactsDialog()"
            ><v-list-item-title>Contacts</v-list-item-title></v-list-item
          >
        </v-list>
      </v-menu>
    </div>

    <div class="v-system-bar2" :class="{ 'dark-bar2': store.dark }">
      <span :class="{ 'dark-text': store.dark }">Current database: {{ activeDbName }}</span>

      <button
        class="panelbutton roundbtn play"
        style="margin-left: 5px"
        title="Run"
        @click="store.executeCurrentQuery()"
        :disabled="!store.activeDb || !store.activeTab?.query.trim()"
      >
        <svg version="1.1" width="16px" height="16px" viewBox="0 0 779.652 779.652" fill="green">
          <path
            d="M679.503,349.728L151.09,9.181C119.742-7.703,83.832-5.951,83.832,54.688v670.58c0,55.408,38.525,64.17,67.258,45.506l528.442-340.547C701.255,407.975,701.255,371.953,679.503,349.728z"
          />
        </svg>
      </button>
      <button
        v-if="store.isRunningQuery"
        class="panelbutton roundbtn cancel"
        title="Stop"
        @click="store.cancelQuery()"
      >
        <div
          style="display: block; width: 12px; height: 12px; background: red; border-radius: 2px"
        ></div>
      </button>
      <button class="panelbutton roundbtn" title="Create query" @click="store.createTab()">
        <svg width="16" height="16" viewBox="2 2 12 12" fill="currentColor">
          <path
            fill-rule="evenodd"
            d="M8 3.5a.5.5 0 0 1 .5.5v4a.5.5 0 0 1-.5.5H4a.5.5 0 0 1 0-1h3.5V4a.5.5 0 0 1 .5-.5z"
          />
          <path
            fill-rule="evenodd"
            d="M7.5 8a.5.5 0 0 1 .5-.5h4a.5.5 0 0 1 0 1H8.5V12a.5.5 0 0 1-1 0V8z"
          />
        </svg>
      </button>
      <div v-if="pendingRequests > 0" class="loading-indicator">
        <v-progress-circular indeterminate size="16" width="2" color="primary" class="mr-1" />
        <span class="loading-text">Loading...</span>
      </div>
      <!-- <span v-if="store.activeTab?.status" class="query-status" :class="{ 'dark-text': store.dark }">{{ store.activeTab.status }}</span> -->
    </div>

    <div class="panes-container">
      <splitpanes class="default-theme" vertical>
        <pane :min-size="5" :size="13">
          <div class="left-pane" :class="{ 'dark-bg': store.dark }">
            <LeftMenu />
          </div>
        </pane>
        <pane :size="87">
          <div class="right-pane" :class="{ 'dark-bg': store.dark }">
            <div class="tabs-bar" :class="{ 'dark-bg': store.dark }">
              <div
                v-for="tab in store.tabs"
                :key="tab.id"
                class="tab-item"
                :class="{ 'tab-active': tab.active, 'dark-tab': store.dark }"
                @click="switchTab(tab.id)"
              >
                <span>{{ tab.name }}</span>
                <span class="tab-close" @click.stop="store.closeTab(tab.id)" title="Close"
                  >&times;</span
                >
              </div>
            </div>
            <div class="right-pane-content">
              <EditTable
                v-if="store.activeTab?.type === 'edit-table'"
                :key="store.activeTab.id"
                :tab="store.activeTab"
                style="height: 100%"
              />
              <EditIndex
                v-else-if="store.activeTab?.type === 'edit-index'"
                :key="store.activeTab.id"
                :tab="store.activeTab"
                style="height: 100%"
              />
              <splitpanes v-else class="default-theme" horizontal>
                <pane :size="50" :min-size="10" style="overflow: hidden">
                  <SqlEditor
                    v-if="store.activeTab"
                    v-model="store.activeTab.query"
                    style="height: 100%"
                  />
                </pane>
                <pane :size="50" :min-size="10">
                  <ResultGrid
                    :resultMulti="store.activeTab?.resultMulti ?? []"
                    :globalError="store.globalError"
                    :idconnect="store.activeTab?.idconnect ?? null"
                    :dark="store.dark"
                    style="height: 100%"
                  />
                </pane>
              </splitpanes>
            </div>
            <div class="statusbar" :class="{ 'dark-bg': store.dark }">
              <span class="statusbar-right" :class="{ 'dark-text': store.dark }"
                >NBAdmin: 8.0.63{{
                  store.serverVersion ? ', NitrosBase: ' + store.serverVersion : ''
                }}</span
              >
              <span class="statusbar-right" :class="{ 'dark-text': store.dark }">{{
                store.activeTab?.status || ''
              }}</span>
            </div>
          </div>
        </pane>
      </splitpanes>
    </div>

    <v-dialog v-model="store.portDialog.show" max-width="400">
      <v-card>
        <v-card-title>Port busy, please select another</v-card-title>
        <v-card-text>
          <v-text-field v-model="newPort" label="Port" type="number" hide-details />
        </v-card-text>
        <v-card-actions>
          <v-btn @click="store.portDialog.show = false">Cancel</v-btn>
          <v-btn color="primary" @click="retryPortDialog">Retry</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="store.createDbDialog.show" max-width="420">
      <v-card>
        <v-card-title class="dialog-title">Create database</v-card-title>
        <v-card-text>
          <div class="field-block">
            <label>DB name</label>
            <v-text-field
              v-model="store.createDbDialog.dbname"
              density="compact"
              variant="outlined"
              hide-details
              autofocus
            />
          </div>
          <div class="field-block">
            <label>Port</label>
            <v-text-field
              v-model.number="store.createDbDialog.port"
              type="number"
              density="compact"
              variant="outlined"
              hide-details
            />
          </div>
          <div class="field-block">
            <label>Path</label>
            <v-text-field
              v-model="store.createDbDialog.dbpath"
              density="compact"
              variant="outlined"
              hide-details
            />
          </div>
          <v-alert v-if="store.createDbDialog.error" type="error" density="compact" class="mt-2">{{
            store.createDbDialog.error
          }}</v-alert>
        </v-card-text>
        <v-card-actions class="dialog-actions">
          <v-btn @click="store.closeCreateDbDialog()">Cancel</v-btn>
          <v-btn color="primary" :loading="store.loading" @click="store.createDatabase()"
            >Save</v-btn
          >
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="store.openDbDialog.show" max-width="420">
      <v-card>
        <v-card-title class="dialog-title">Open database</v-card-title>
        <v-card-text>
          <div class="field-block">
            <label>DB name</label>
            <v-text-field
              v-model="store.openDbDialog.dbname"
              density="compact"
              variant="outlined"
              hide-details
              autofocus
            />
          </div>
          <div class="field-block">
            <label>Port</label>
            <v-text-field
              v-model.number="store.openDbDialog.port"
              type="number"
              density="compact"
              variant="outlined"
              hide-details
            />
          </div>
          <div class="field-block">
            <label>Path</label>
            <v-text-field
              v-model="store.openDbDialog.dbpath"
              density="compact"
              variant="outlined"
              hide-details
            />
          </div>
          <v-alert v-if="store.openDbDialog.error" type="error" density="compact" class="mt-2">{{
            store.openDbDialog.error
          }}</v-alert>
        </v-card-text>
        <v-card-actions class="dialog-actions">
          <v-btn @click="store.closeOpenDbDialog()">Cancel</v-btn>
          <v-btn color="primary" :loading="store.loading" @click="store.openDatabase()">Open</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="store.openDbConfirm.show" max-width="420">
      <v-card>
        <v-card-title>Verify path</v-card-title>
        <v-card-text>{{ store.openDbConfirm.message }}</v-card-text>
        <v-card-actions>
          <v-btn @click="store.openDbConfirm.show = false">Edit path</v-btn>
          <v-btn color="primary" @click="store.confirmOpenDatabase()">Open</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="store.backupDialog.show" max-width="420">
      <v-card>
        <v-card-title class="dialog-title">Backup...</v-card-title>
        <v-card-text>
          <div class="field-block">
            <label>Backup path</label>
            <v-text-field
              v-model="store.backupDialog.dbpath"
              density="compact"
              variant="outlined"
              hide-details
              autofocus
            />
          </div>
          <v-alert v-if="store.backupDialog.error" type="error" density="compact" class="mt-2">{{
            store.backupDialog.error
          }}</v-alert>
        </v-card-text>
        <v-card-actions class="dialog-actions">
          <v-btn :disabled="store.loading" @click="store.closeBackupDialog()">Cancel</v-btn>
          <v-btn
            color="primary"
            :loading="store.loading"
            :disabled="store.loading"
            @click="store.backupDatabase()"
            >Backup</v-btn
          >
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="store.backupWarningConfirm.show" max-width="420">
      <v-card>
        <v-card-title>Path warning</v-card-title>
        <v-card-text>{{ store.backupWarningConfirm.message }}</v-card-text>
        <v-card-actions>
          <v-btn @click="store.cancelBackupWarning()">Cancel</v-btn>
          <v-btn color="warning" @click="store.confirmBackupWithWarning()">Send anyway</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="store.restoreDialog.show" max-width="420">
      <v-card>
        <v-card-title class="dialog-title">Restore...</v-card-title>
        <v-card-text>
          <div class="field-block">
            <label>Backup path</label>
            <v-text-field
              v-model="store.restoreDialog.backuppath"
              placeholder="please select backup folder"
              density="compact"
              variant="outlined"
              hide-details
              autofocus
            />
          </div>
          <v-alert v-if="store.restoreDialog.error" type="error" density="compact" class="mt-2">{{
            store.restoreDialog.error
          }}</v-alert>
        </v-card-text>
        <v-card-actions class="dialog-actions">
          <v-btn :disabled="store.loading" @click="store.closeRestoreDialog()">Cancel</v-btn>
          <v-btn
            color="primary"
            :loading="store.loading"
            :disabled="store.loading"
            @click="store.restoreDatabase()"
            >Restore</v-btn
          >
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="store.restoreWarningConfirm.show" max-width="420">
      <v-card>
        <v-card-title>Path warning</v-card-title>
        <v-card-text>{{ store.restoreWarningConfirm.message }}</v-card-text>
        <v-card-actions>
          <v-btn @click="store.cancelRestoreWarning()">Cancel</v-btn>
          <v-btn color="warning" @click="store.confirmRestoreWithWarning()">Send anyway</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="store.restoreConfirm.show" max-width="420">
      <v-card>
        <v-card-title>Confirm restore</v-card-title>
        <v-card-text>{{ store.restoreConfirm.message }}</v-card-text>
        <v-card-actions>
          <v-btn @click="store.restoreConfirm.show = false">Cancel</v-btn>
          <v-btn color="primary" @click="store.confirmRestore()">Restore</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="store.deleteConfirm.show" max-width="420">
      <v-card>
        <v-card-title>Confirm delete</v-card-title>
        <v-card-text>{{ store.deleteConfirm.message }}</v-card-text>
        <v-card-actions>
          <v-btn @click="store.deleteConfirm.show = false">Cancel</v-btn>
          <v-btn color="error" @click="store.proceedDeleteDb()">Delete</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="store.deleteTableConfirm.show" max-width="420">
      <v-card>
        <v-card-title>Confirm delete table</v-card-title>
        <v-card-text>{{ store.deleteTableConfirm.message }}</v-card-text>
        <v-card-actions>
          <v-btn @click="store.deleteTableConfirm.show = false">Cancel</v-btn>
          <v-btn color="error" @click="store.proceedDeleteTable()">Delete</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="store.deleteIndexConfirm.show" max-width="420">
      <v-card>
        <v-card-title>Confirm delete index</v-card-title>
        <v-card-text>{{ store.deleteIndexConfirm.message }}</v-card-text>
        <v-card-actions>
          <v-btn @click="store.deleteIndexConfirm.show = false">Cancel</v-btn>
          <v-btn color="error" @click="store.proceedDeleteIndex()">Delete</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="store.infoDialog.show" max-width="400">
      <v-card>
        <v-card-title>Database info</v-card-title>
        <v-card-text>
          <div class="info-line"><strong>Name:</strong> {{ store.infoDialog.dbname }}</div>
          <div class="info-line"><strong>Port:</strong> {{ store.infoDialog.port }}</div>
          <div class="info-line">
            <strong>Version:</strong> Database: {{ store.infoDialog.version || '—' }}
            {{ store.infoDialog.trial ? '(trial)' : '' }}
          </div>
          <div class="info-line"><strong>Path:</strong> {{ store.infoDialog.dbpath || '—' }}</div>
        </v-card-text>
        <v-card-actions>
          <v-btn color="primary" @click="store.closeInfoDialog()">Ok</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="store.contactsDialog.show" max-width="400">
      <v-card>
        <v-card-title>Contacts</v-card-title>
        <v-card-text>
          <div class="info-line"><strong>Email:</strong> support@nitrosbase.com</div>
        </v-card-text>
        <v-card-actions>
          <v-btn color="primary" @click="store.closeContactsDialog()">Ok</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-snackbar v-model="store.snackbar.show" :color="store.snackbar.color" timeout="3000">
      {{ store.snackbar.message }}
    </v-snackbar>

    <input
      ref="fileInput"
      type="file"
      accept="application/sql,text/sql,text/x-sql,text/plain"
      style="display: none"
      @change="onFileSelected"
    />
  </v-app>
</template>
<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useAppStore } from '@/stores/app'
import LeftMenu from '@/components/LeftMenu.vue'
import SqlEditor from '@/components/SqlEditor.vue'
import ResultGrid from '@/components/ResultGrid.vue'
import EditTable from '@/components/EditTable.vue'
import EditIndex from '@/components/EditIndex.vue'
import { Splitpanes, Pane } from 'splitpanes'
import { pendingRequests } from '@/api/client'
import 'splitpanes/dist/splitpanes.css'

const store = useAppStore()
const activeDbName = computed(() => store.activeDb?.dbname || '')
const newPort = ref(0)

function retryPortDialog() {
  const pd = store.portDialog
  if (pd && newPort.value > 0) {
    if (pd.action === 'create') {
      store.createDatabaseWithPort(Number(newPort.value))
    } else if (pd.action === 'open') {
      store.openDatabaseWithPort(Number(newPort.value))
    } else {
      store.startDb(Number(newPort.value))
    }
  }
  store.portDialog.show = false
}

// === Open file (Query) ===
const fileInput = ref<HTMLInputElement | null>(null)

function openFileInput() {
  fileInput.value?.click()
}

function onFileSelected(e: Event) {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.readAsText(file, 'UTF-8')
  reader.onload = (readerEvent) => {
    const content = (readerEvent.target?.result as string) || ''
    // Новая вкладка с контентом файла, но обычным именем Query N (как New query)
    store.createTab(undefined, content)
  }
  // Сбрасываем value, чтобы повторный выбор того же файла сработал
  target.value = ''
}

// === Hotkeys (как в старом: ctrl+n / ctrl+o / ctrl+s) ===
function onKeydown(e: KeyboardEvent) {
  if (!(e.ctrlKey || e.metaKey)) return
  const key = e.key.toLowerCase()
  if (key === 'n') {
    e.preventDefault()
    store.createTab()
  } else if (key === 'o') {
    e.preventDefault()
    openFileInput()
  } else if (key === 's') {
    e.preventDefault()
    store.saveActiveTab()
  }
}

function switchTab(id: number) {
  store.tabs.forEach((t: any) => (t.active = false))
  const tab = store.tabs.find((t: any) => t.id === id)
  if (tab) tab.active = true
  // Авто-скролл к активной вкладке (если она за пределами видимой области)
  nextTick(() => {
    const bar = document.querySelector('.tabs-bar')
    const active = document.querySelector('.tab-item.tab-active')
    if (bar && active) {
      active.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
    }
  })
}

onMounted(async () => {
  await store.loadDBList()
  // Восстанавливаем вкладки после загрузки списка БД (как в старом)
  store.restoreTabs()
  if (store.guid && store.token) {
    const { createIdconnect } = await import('@/api/client')
    const resp = await createIdconnect(store.guid, store.token)
    if (!resp.err && resp.idconnect !== undefined && store.tabs[0]) {
      store.tabs[0].idconnect = resp.idconnect
    }
  }
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('beforeunload', closeAllIdconnects)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('beforeunload', closeAllIdconnects)
})

function closeAllIdconnects() {
  // После logout не сохраняем вкладки: они уже очищены в store.
  if (!store.token) return
  // Сохраняем вкладки перед закрытием/обновлением (как в старом)
  store.saveTabsToStorage()
  const ids = store.tabs.map((t: any) => t.idconnect).filter((id: any) => id !== null) as number[]
  if (ids.length > 0 && store.guid && store.token) {
    import('@/api/client').then(({ closeIdconnect }) => {
      closeIdconnect(ids, store.guid!, store.token!).catch(() => {})
    })
  }
}
</script>

<style>
body {
  font-size: 13px;
  color: #555;
}
html,
body {
  height: 100%;
  margin: 0;
  overflow: hidden;
}
.v-system-bar {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  overflow: hidden;
  height: 30px;
  border-bottom: 1px solid #eee;
  background-color: white;
}
.v-system-bar.dark-bar {
  background-color: var(--dark-bg);
  border-bottom: 1px solid var(--dark-border);
}
.v-system-bar2 {
  display: flex;
  align-items: center;
  background-color: #eee;
  height: 40px;
}
.v-system-bar2 span {
  margin-left: 13px;
  font-size: 10pt;
  white-space: nowrap;
}
.v-system-bar2.dark-bar2 {
  background-color: var(--dark-bg);
  border-bottom: 1px solid var(--dark-border);
}
.dark-text {
  color: var(--dark-text) !important;
}
.panelbutton {
  color: #000;
  opacity: 0.8;
  cursor: pointer;
  border: 1px solid black;
  margin: 1px;
}
.roundbtn {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  font-size: 16px;
  cursor: pointer;
  border: none;
  background-color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  line-height: 1;
}
.roundbtn:hover {
  background-color: #ececec;
  border: 1px solid white;
  outline: none;
}
.roundbtn:focus {
  border: 1px solid white;
  outline: none;
}
.roundbtn svg {
  display: block;
}
.panes-container {
  margin: 0;
  padding: 0;
  height: calc(100% - 30px - 40px);
  display: flex;
  width: 100%;
  overflow: hidden;
}
.splitpanes.default-theme .splitpanes__pane {
  background-color: white;
  color: #555;
}
.v-theme--dark .splitpanes.default-theme .splitpanes__pane {
  background-color: var(--dark-bg) !important;
  color: var(--dark-text) !important;
}
.v-theme--dark .default-theme.splitpanes--horizontal > .splitpanes__splitter,
.v-theme--dark .default-theme.splitpanes--vertical > .splitpanes__splitter {
  border-color: var(--dark-border);
  background: var(--dark-border);
}
.default-theme.splitpanes--vertical > .splitpanes__splitter,
.default-theme .splitpanes--vertical > .splitpanes__splitter {
  border-right: 1px solid #eee;
  border-left: 1px solid #eee;
}
.default-theme.splitpanes--horizontal > .splitpanes__splitter,
.default-theme .splitpanes--horizontal > .splitpanes__splitter {
  border-top: 1px solid #eee;
  border-bottom: 1px solid #eee;
}
.left-pane {
  position: relative;
  height: 100%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.left-pane.dark-bg {
  background-color: var(--dark-bg);
}
.tabs-bar {
  display: flex;
  border-bottom: 2px solid #ddd;
  background-color: #f9f9f9;
  height: 40px;
  flex-shrink: 0;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: thin;
}
.tabs-bar::-webkit-scrollbar {
  height: 4px;
}
.tabs-bar::-webkit-scrollbar-thumb {
  background: #ccc;
  border-radius: 2px;
}
.tabs-bar.dark-bg {
  background-color: var(--dark-bg);
  border-bottom: 2px solid var(--dark-border);
}
.tabs-bar.dark-bg::-webkit-scrollbar-thumb {
  background: var(--dark-border);
}
.tab-item {
  display: flex;
  align-items: center;
  padding: 0 10px;
  cursor: pointer;
  font-size: 12px;
  color: #555;
  border-right: 1px solid #ddd;
  background-color: #f9f9f9;
  user-select: none;
  flex-shrink: 0;
  max-width: 180px;
  overflow: hidden;
  white-space: nowrap;
  height: 40px;
}
.tab-item > span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tab-item.tab-active {
  background-color: white;
  border-bottom: 2px solid white;
  margin-bottom: -2px;
  font-weight: 500;
}
.tab-item:hover {
  background-color: #eee;
}
.tab-close {
  margin-left: 6px;
  color: #c8c8c8;
  font-size: 14px;
  font-weight: bold;
}
.tab-close:hover {
  color: red;
}
.dark-tab {
  color: var(--dark-text);
  background-color: var(--dark-surface);
  border-right: 1px solid var(--dark-border);
}
.dark-tab.tab-active {
  background-color: var(--dark-bg);
  border-bottom: 2px solid var(--dark-bg);
}
.right-pane {
  flex: 1;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.right-pane-content {
  flex: 1;
  overflow: hidden;
}
.right-pane.dark-bg {
  background-color: var(--dark-bg);
}
.statusbar {
  height: 28px;
  line-height: 28px;
  border-top: 1px solid #eee;
  padding: 0 10px;
  font-size: 11px;
  color: blueviolet;
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.statusbar-right {
  font-size: 11px;
}
.loading-indicator {
  display: flex;
  align-items: center;
  margin-left: 10px;
  gap: 4px;
}
.menubaritem {
  padding: 4pt 0.5em 4pt 0.5em !important;
  text-transform: none;
  font-size: 13px;
  color: #555;
}
.v-list-item:hover {
  background: rgba(127, 127, 127, 0.75);
  cursor: pointer;
}
.v-list-item:hover .v-list-item-title {
  color: white;
}
.dark-bar .menubaritem {
  color: var(--dark-text);
}
.menubaritem {
  padding: 4pt 0.5em 4pt 0.5em !important;
  text-transform: none;
  font-size: 13px;
  color: #555;
}
.dark-bar .menubaritem {
  color: var(--dark-text);
}
.info-line {
  padding: 4px 0;
  font-size: 13px;
  color: #555;
}
/* === Стиль диалогов как в старом проекте (компромисс) === */
.dialog-title {
  border-bottom: 1px solid #eceeef;
  padding-bottom: 12px;
}
.v-theme--dark .dialog-title {
  border-bottom: 1px solid var(--dark-border);
}
.dialog-actions {
  justify-content: flex-end;
  padding-top: 8px;
}
/* Название поля НАД полем (статичное) */
.field-block {
  margin-bottom: 12px;
}
.field-block label {
  display: block;
  font-size: 13px;
  color: #555;
  margin-bottom: 4px;
}
.v-theme--dark .field-block label {
  color: var(--dark-text);
}
</style>
