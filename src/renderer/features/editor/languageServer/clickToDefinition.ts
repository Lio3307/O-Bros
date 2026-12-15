import { jumpToDefinition } from '@codemirror/lsp-client'
import { EditorSelection } from '@codemirror/state'
import { EditorView } from '@codemirror/view'

const MAIN_BUTTON = 0

function isDefinitionClick(event: MouseEvent): boolean {
  return event.button === MAIN_BUTTON && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey
}

export const clickToDefinition = EditorView.domEventHandlers({
  mousedown(event, view) {
    if (!isDefinitionClick(event)) {
      return false
    }
    const position = view.posAtCoords({ x: event.clientX, y: event.clientY })
    if (position === null) {
      return false
    }
    view.dispatch({ selection: EditorSelection.cursor(position) })
    if (!jumpToDefinition(view)) {
      return false
    }
    event.preventDefault()
    return true
  }
})
