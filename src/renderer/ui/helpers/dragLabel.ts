import type { DragEvent } from 'react'

const LABEL_OFFSET_PX = 12

export function showDragLabel(event: DragEvent, text: string): void {
  const label = document.createElement('div')
  label.className = 'drag-label'
  label.textContent = text
  document.body.appendChild(label)
  event.dataTransfer.setDragImage(label, LABEL_OFFSET_PX, LABEL_OFFSET_PX)
  requestAnimationFrame(() => label.remove())
}
