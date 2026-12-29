import { act, fireEvent } from '@testing-library/react'
import type { Editor } from '@tiptap/react'

const editorOf = (field: HTMLElement) => (field as HTMLElement & { editor: Editor }).editor

export function typeText(field: HTMLElement, text: string) {
  act(() => {
    const { view } = editorOf(field)
    for (const character of text) {
      const { from, to } = view.state.selection
      const insert = () => view.state.tr.insertText(character, from, to)
      if (!view.someProp('handleTextInput', (handle) => handle(view, from, to, character, insert))) view.dispatch(insert())
    }
  })
}

export const pressEnter = (field: HTMLElement, { shiftKey = false } = {}) =>
  fireEvent.keyDown(field, { key: 'Enter', keyCode: 13, shiftKey })

export const moveCaretToEnd = (field: HTMLElement) => act(() => void editorOf(field).commands.setTextSelection(1e6))

export const selectAll = (field: HTMLElement) => act(() => void editorOf(field).commands.selectAll())
