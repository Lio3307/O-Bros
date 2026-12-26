import { Copy, ExternalLink, Pencil, SquareTerminal, Trash2 } from 'lucide-react'
import { lastPathSegment } from '../../../shared/paths'
import { useFileDialogStore } from '../../state/fileDialogStore'
import type { PopupMenuItem } from '../../ui/molecules/PopupMenu'
import { copyPath, openFolderInTerminal, revealInFileExplorer } from '../files/fileActions'

const ICON_SIZE = 14

export function openFolderRename(folderPath: string): void {
  useFileDialogStore.getState().open({ kind: 'rename', path: folderPath, name: lastPathSegment(folderPath), isFolder: true })
}

export function openFolderDelete(folderPath: string): void {
  useFileDialogStore.getState().open({ kind: 'delete', path: folderPath, name: lastPathSegment(folderPath), isFolder: true })
}

export function buildProjectFolderMenuItems(folderPath: string): PopupMenuItem[] {
  return [
    { label: 'Open in Terminal', icon: <SquareTerminal size={ICON_SIZE} />, onSelect: () => openFolderInTerminal(folderPath) },
    { label: 'Reveal in File Explorer', icon: <ExternalLink size={ICON_SIZE} />, onSelect: () => void revealInFileExplorer(folderPath) },
    { label: 'Copy Path', icon: <Copy size={ICON_SIZE} />, onSelect: () => void copyPath(folderPath) },
    { label: 'Rename', icon: <Pencil size={ICON_SIZE} />, hint: 'F2', hasSeparatorBefore: true, onSelect: () => openFolderRename(folderPath) },
    { label: 'Delete', icon: <Trash2 size={ICON_SIZE} />, hint: 'Del', isDanger: true, onSelect: () => openFolderDelete(folderPath) }
  ]
}
