<template>
  <div class="sql-editor" ref="editorRef">
    <Codemirror
      :model-value="modelValue"
      @update:model-value="$emit('update:modelValue', $event)"
      :extensions="extensions"
      :disabled="disabled"
      @ready="onReady"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted } from 'vue'
import { Codemirror } from 'vue-codemirror'
import { sql } from '@codemirror/lang-sql'
import { EditorView } from 'codemirror'
import { useAppStore } from '@/stores/app'
import { githubDarkExtensions } from '@/utils/githubDarkTheme'

const props = defineProps<{
  modelValue: string
  disabled?: boolean
}>()

defineEmits<{
  'update:modelValue': [value: string]
}>()

const store = useAppStore()
const editorRef = ref<HTMLElement | null>(null)
const view = ref<EditorView | null>(null)

function onReady(payload: { view: EditorView }) {
  view.value = payload.view
}

// При смене активной вкладки — курсор в конец содержимого (после восстановления/переключения)
watch(
  () => store.activeTab?.id,
  () => {
    nextTick(() => {
      const v = view.value
      if (!v) return
      const end = v.state.doc.length
      v.dispatch({ selection: { anchor: end } })
      v.focus()
    })
  },
)

onMounted(() => {
  const parent = editorRef.value?.parentElement
  if (parent) {
    const updateHeight = () => {
      const h = parent.clientHeight
      const cm = editorRef.value?.querySelector('.cm-editor') as HTMLElement
      if (cm) cm.style.height = h + 'px'
    }
    updateHeight()
    const obs = new ResizeObserver(updateHeight)
    obs.observe(parent)
  }
})

const extensions = computed(() => [
  sql({ upperCaseKeywords: true }),
  EditorView.lineWrapping,
  ...(store.dark ? githubDarkExtensions() : []),
])
</script>

<style scoped>
.sql-editor {
  height: 100%;
  width: 100%;
  overflow: hidden;
}
</style>
