import { useState } from 'react'

interface TitleInputProps {
  value: string
  maxLength: number
  inputLabel?: string
  onCommit: (value: string) => void
  onEditingChange: (isEditing: boolean) => void
}

interface EditableTitleProps extends TitleInputProps {
  isEditing: boolean
  className?: string
}

function TitleInput({ value, maxLength, inputLabel = 'Name', onCommit, onEditingChange }: TitleInputProps) {
  const [draft, setDraft] = useState(value)

  function commitDraft(): void {
    const trimmed = draft.trim()
    if (trimmed.length > 0 && trimmed !== value) {
      onCommit(trimmed)
    }
    onEditingChange(false)
  }

  return (
    <input
      className="editable-title-input"
      aria-label={inputLabel}
      autoFocus
      maxLength={maxLength}
      value={draft}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setDraft(event.target.value)}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          commitDraft()
        }
        if (event.key === 'Escape') {
          onEditingChange(false)
        }
      }}
      onBlur={() => onEditingChange(false)}
    />
  )
}

export function EditableTitle({ isEditing, className, ...input }: EditableTitleProps) {
  if (isEditing) {
    return <TitleInput {...input} />
  }
  return (
    <span className={className} onDoubleClick={() => input.onEditingChange(true)}>
      {input.value}
    </span>
  )
}
