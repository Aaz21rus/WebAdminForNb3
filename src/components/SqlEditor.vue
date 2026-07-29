<template>
  <div class="sql-editor" ref="editorRef">
    <Codemirror
      :model-value="modelValue"
      @update:model-value="$emit('update:modelValue', $event)"
      :extensions="extensions"
      :disabled="disabled"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { Codemirror } from 'vue-codemirror'
import { sql } from '@codemirror/lang-sql'
import { oneDark } from '@codemirror/theme-one-dark'
import { EditorView } from 'codemirror'
import { useAppStore } from '@/stores/app'

const props = defineProps<{
  modelValue: string
  disabled?: boolean
}>()

defineEmits<{
  'update:modelValue': [value: string]
}>()

const store = useAppStore()
const editorRef = ref<HTMLElement | null>(null)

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
  store.dark ? oneDark : [],
])
</script>

<style scoped>
.sql-editor {
  height: 100%;
  width: 100%;
  overflow: hidden;
}
</style>
