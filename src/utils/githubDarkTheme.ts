/**
 * GitHub Dark тема для CodeMirror 6.
 * Согласована с CSS-переменными окружения (--dark-bg, --dark-text и т.д.)
 * Заменяет oneDark (Atom), который визуально отличался от GitHub Dark.
 */
import { EditorView } from 'codemirror'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

const bg = '#0d1117'
const surface = '#161b22'
const border = '#30363d'
const text = '#c9d1d9'
const cursor = '#c9d1d9'
const selection = '#264f78'
const keyword = '#ff7b72'
const string = '#a5d6ff'
const number = '#79c0ff'
const comment = '#8b949e'
const functionName = '#d2a8ff'
const typeName = '#ffa657'
const propertyName = '#79c0ff'
const lineHighlight = '#161b22'
const gutterText = '#484f58'
const gutterActiveText = '#8b949e'

/** Базовые стили редактора (фон, текст, курсор, выделение, gutter) */
const githubDarkTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: bg,
      color: text,
      height: '100%',
      fontSize: '13px',
    },
    '.cm-content': {
      caretColor: cursor,
    },
    '&.cm-focused': {
      outline: 'none',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
      backgroundColor: selection,
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: cursor,
    },
    '.cm-gutters': {
      backgroundColor: surface,
      color: gutterText,
      borderRight: `1px solid ${border}`,
    },
    '.cm-activeLine': {
      backgroundColor: lineHighlight,
    },
    '.cm-activeLineGutter': {
      backgroundColor: lineHighlight,
      color: gutterActiveText,
    },
    '.cm-lineNumbers .cm-gutterElement': {
      minWidth: '2.5em',
    },
    '.cm-matchingBracket': {
      backgroundColor: 'rgba(88,166,255,0.15)',
      outline: 'none',
    },
    '.cm-selectionMatch': {
      backgroundColor: 'rgba(88,166,255,0.2)',
    },
    '&.cm-focused .cm-matchingBracket': {
      backgroundColor: 'rgba(88,166,255,0.25)',
    },
    '.cm-scroller': {
      fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
      lineHeight: '1.5',
    },
    '.cm-tooltip': {
      backgroundColor: surface,
      color: text,
      border: `1px solid ${border}`,
    },
    '.cm-panels': {
      backgroundColor: surface,
      color: text,
    },
    '.cm-searchMatch': {
      backgroundColor: 'rgba(210,168,255,0.2)',
    },
  },
  { dark: true },
)

/** Подсветка синтаксиса в палитре GitHub Dark */
const githubDarkHighlight = HighlightStyle.define([
  { tag: t.keyword, color: keyword },
  { tag: [t.name, t.deleted, t.character, t.macroName], color: text },
  { tag: [t.propertyName, t.attributeName], color: propertyName },
  { tag: [t.function(t.variableName), t.labelName], color: functionName },
  { tag: [t.typeName, t.className, t.namespace, t.definition(t.typeName)], color: typeName },
  { tag: [t.number, t.bool, t.null], color: number },
  { tag: [t.string, t.special(t.string)], color: string },
  { tag: [t.comment, t.lineComment, t.blockComment], color: comment, fontStyle: 'italic' },
  { tag: [t.operator, t.punctuation], color: text },
  { tag: t.invalid, color: '#f85149' },
])

/** Полный набор расширений для тёмной темы редактора */
export function githubDarkExtensions() {
  return [githubDarkTheme, syntaxHighlighting(githubDarkHighlight)]
}
