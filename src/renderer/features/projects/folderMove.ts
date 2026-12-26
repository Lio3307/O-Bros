import { useState, type DragEvent } from 'react'
import { comparablePath, isPathInside, lastPathSegment, parentPath } from '../../../shared/paths'
import { useFileDialogStore } from '../../state/fileDialogStore'
import { showDragLabel } from '../../ui/helpers/dragLabel'

const PROJECT_FOLDER_DRAG_TYPE = 'application/x-obros-project-folder'

let draggedFolderPath: string | null = null

export function startFolderDrag(event: DragEvent, folderPath: string): void {
  draggedFolderPath = folderPath
  event.dataTransfer.setData(PROJECT_FOLDER_DRAG_TYPE, folderPath)
  event.dataTransfer.effectAllowed = 'move'
  showDragLabel(event, `Move ${lastPathSegment(folderPath)}`)
}

export function endFolderDrag(): void {
  draggedFolderPath = null
}

export function canMoveInto(folderPath: string, targetFolder: string): boolean {
  return !isPathInside(targetFolder, folderPath) && comparablePath(parentPath(folderPath), true) !== comparablePath(targetFolder, true)
}

export interface FolderDropHandlers {
  onDragOver: (event: DragEvent) => void
  onDragLeave: (event: DragEvent) => void
  onDrop: (event: DragEvent) => void
}

export function useFolderDropTarget(targetFolder: string): { isOver: boolean; dropHandlers: FolderDropHandlers } {
  const [isOver, setIsOver] = useState(false)

  function acceptsDrag(event: DragEvent): boolean {
    return event.dataTransfer.types.includes(PROJECT_FOLDER_DRAG_TYPE) && draggedFolderPath !== null && canMoveInto(draggedFolderPath, targetFolder)
  }

  function onDragOver(event: DragEvent): void {
    if (!acceptsDrag(event)) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = 'move'
    setIsOver(true)
  }

  function onDragLeave(event: DragEvent): void {
    const isStillInside = event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)
    if (!isStillInside) {
      setIsOver(false)
    }
  }

  function onDrop(event: DragEvent): void {
    setIsOver(false)
    const folderPath = draggedFolderPath
    if (!acceptsDrag(event) || folderPath === null) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    endFolderDrag()
    useFileDialogStore.getState().open({ kind: 'move', path: folderPath, targetFolder })
  }

  return { isOver, dropHandlers: { onDragOver, onDragLeave, onDrop } }
}
