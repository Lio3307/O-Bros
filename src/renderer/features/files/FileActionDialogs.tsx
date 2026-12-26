import { File, Folder } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ENTRY_NAME_PROBLEM_TEXT, findEntryNameProblem } from '../../../shared/entryName'
import { lastPathSegment } from '../../../shared/paths'
import { pluralize } from '../../../shared/pluralize'
import { useFileDialogStore, type FileDialog } from '../../state/fileDialogStore'
import { Button } from '../../ui/atoms/Button'
import { Modal } from '../../ui/molecules/Modal'
import { createEntry, deleteEntry, moveEntry, openTerminalCountInside, renameEntry } from './fileActions'
import './fileDialogs.css'

const ICON_SIZE = 14

function EntryPlace({ path, isFolder, label }: { path: string; isFolder: boolean; label?: string }) {
  return (
    <div className="entry-place" title={path}>
      {label !== undefined && <span className="entry-place-label">{label}</span>}
      {isFolder ? <Folder size={ICON_SIZE} /> : <File size={ICON_SIZE} />}
      <span className="entry-place-path mono">{path}</span>
    </div>
  )
}

function nameEndWithoutExtension(name: string, isFolder: boolean): number {
  const dot = name.lastIndexOf('.')
  return isFolder || dot <= 0 ? name.length : dot
}

function dialogTitle(dialog: Extract<FileDialog, { kind: 'create' | 'rename' }>): string {
  if (dialog.kind === 'rename') {
    return dialog.isFolder ? 'Rename folder' : 'Rename file'
  }
  return dialog.entryKind === 'file' ? 'New file' : 'New folder'
}

function NameDialog({ dialog }: { dialog: Extract<FileDialog, { kind: 'create' | 'rename' }> }) {
  const close = useFileDialogStore((state) => state.close)
  const inputRef = useRef<HTMLInputElement>(null)
  const startName = dialog.kind === 'rename' ? dialog.name : ''
  const isFolder = dialog.kind === 'rename' ? dialog.isFolder : dialog.entryKind === 'folder'
  const [name, setName] = useState(startName)
  const [isWorking, setIsWorking] = useState(false)

  const problem = findEntryNameProblem(name)
  const isUnchanged = dialog.kind === 'rename' && name.trim() === startName
  const shownProblem = problem === null || name === '' ? null : ENTRY_NAME_PROBLEM_TEXT[problem]

  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.setSelectionRange(0, nameEndWithoutExtension(startName, isFolder))
  }, [startName, isFolder])

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault()
    if (problem !== null || isUnchanged) {
      return
    }
    setIsWorking(true)
    const trimmedName = name.trim()
    const succeeded =
      dialog.kind === 'rename'
        ? await renameEntry(dialog.path, trimmedName)
        : await createEntry(dialog.parentPath, trimmedName, dialog.entryKind)
    if (succeeded) {
      close()
    } else {
      setIsWorking(false)
    }
  }

  return (
    <Modal
      title={dialogTitle(dialog)}
      onEscape={close}
      onSubmit={(event) => void submit(event)}
      actions={
        <>
          <Button variant="outline" onClick={close} disabled={isWorking}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isWorking || problem !== null || isUnchanged}>
            {dialog.kind === 'rename' ? 'Rename' : 'Create'}
          </Button>
        </>
      }
    >
      <EntryPlace path={dialog.kind === 'rename' ? dialog.path : dialog.parentPath} isFolder={dialog.kind === 'create' || isFolder} />
      <label className="entry-name-field">
        <span className="entry-name-label">{dialog.kind === 'rename' ? 'New name' : 'Name'}</span>
        <input
          ref={inputRef}
          className={shownProblem === null ? 'field' : 'field field-invalid'}
          value={name}
          aria-invalid={shownProblem !== null}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      {shownProblem !== null && <p className="entry-name-problem">{shownProblem}</p>}
      {dialog.kind === 'rename' && <OpenTerminalsNote path={dialog.path} action="rename" />}
    </Modal>
  )
}

function OpenTerminalsNote({ path, action }: { path: string; action: string }) {
  const count = openTerminalCountInside(path)
  if (count === 0) {
    return null
  }
  return (
    <p className="entry-dialog-warning">
      {pluralize(count, 'terminal is', 'terminals are')} open in this folder. Close {count === 1 ? 'it' : 'them'} first, or Windows will not let you {action} it.
    </p>
  )
}

function MoveDialog({ dialog }: { dialog: Extract<FileDialog, { kind: 'move' }> }) {
  const close = useFileDialogStore((state) => state.close)
  const [isWorking, setIsWorking] = useState(false)
  const name = lastPathSegment(dialog.path)
  const separator = dialog.path.includes('\\') ? '\\' : '/'

  async function confirmMove(): Promise<void> {
    setIsWorking(true)
    if (await moveEntry(dialog.path, dialog.targetFolder)) {
      close()
    } else {
      setIsWorking(false)
    }
  }

  return (
    <Modal
      title={`Move "${name}" into "${lastPathSegment(dialog.targetFolder)}"?`}
      onEscape={close}
      actions={
        <>
          <Button variant="outline" autoFocus onClick={close} disabled={isWorking}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => confirmMove()} disabled={isWorking}>
            Move
          </Button>
        </>
      }
    >
      <EntryPlace label="From" path={dialog.path} isFolder />
      <EntryPlace label="To" path={`${dialog.targetFolder}${separator}${name}`} isFolder />
      <OpenTerminalsNote path={dialog.path} action="move" />
      <p className="muted entry-dialog-note">The folder and everything inside it move to the new place.</p>
    </Modal>
  )
}

function DeleteDialog({ dialog }: { dialog: Extract<FileDialog, { kind: 'delete' }> }) {
  const close = useFileDialogStore((state) => state.close)
  const [isWorking, setIsWorking] = useState(false)

  async function confirmDelete(): Promise<void> {
    setIsWorking(true)
    if (await deleteEntry(dialog.path)) {
      close()
    } else {
      setIsWorking(false)
    }
  }

  return (
    <Modal
      title={`Delete ${dialog.isFolder ? 'folder' : 'file'} "${dialog.name}"?`}
      onEscape={close}
      actions={
        <>
          <Button variant="outline" autoFocus onClick={close} disabled={isWorking}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => confirmDelete()} disabled={isWorking}>
            Move to Recycle Bin
          </Button>
        </>
      }
    >
      <EntryPlace path={dialog.path} isFolder={dialog.isFolder} />
      <OpenTerminalsNote path={dialog.path} action="delete" />
      <p className="muted entry-dialog-note">
        {dialog.isFolder ? 'The folder and everything inside it move' : 'It moves'} to the Recycle Bin or Trash, so you can restore{' '}
        {dialog.isFolder ? 'them' : 'it'} from there.
      </p>
    </Modal>
  )
}

export function FileActionDialogs() {
  const dialog = useFileDialogStore((state) => state.dialog)

  if (dialog === null) {
    return null
  }
  if (dialog.kind === 'delete') {
    return <DeleteDialog dialog={dialog} />
  }
  if (dialog.kind === 'move') {
    return <MoveDialog dialog={dialog} />
  }
  return <NameDialog dialog={dialog} />
}
