import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '../helpers/cn'
import { handlePickerKey } from '../helpers/pickerKeys'
import { useKeyboardList } from '../helpers/useKeyboardList'
import './pickerDialog.css'

interface PickerDialogProps<Item> {
  label: string
  placeholder: string
  query: string
  onQueryChange: (query: string) => void
  items: Item[]
  keyOf: (item: Item) => string
  renderItem: (item: Item) => ReactNode
  onPick: (item: Item) => void
  onClose: () => void
  emptyText: string
  heading?: string
  isDisabled?: boolean
}

export function PickerDialog<Item>(props: PickerDialogProps<Item>) {
  const { label, placeholder, query, onQueryChange, items, keyOf, renderItem, onPick, onClose, emptyText, heading, isDisabled } = props
  const inputRef = useRef<HTMLInputElement>(null)
  const { listRef, selectedIndex, selectAndShow, rowProps } = useKeyboardList()

  useEffect(() => inputRef.current?.focus(), [])
  useEffect(() => selectAndShow(0), [query])

  return (
    <div className="quick-open-backdrop" onMouseDown={onClose}>
      <div className="quick-open" role="dialog" aria-label={label} onMouseDown={(event) => event.stopPropagation()}>
        <input
          ref={inputRef}
          placeholder={placeholder}
          value={query}
          disabled={isDisabled}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={(event) => handlePickerKey(event, { items, selectedIndex, setSelectedIndex: selectAndShow, onClose, onPick })}
        />
        <div ref={listRef} className="quick-open-results">
          {heading !== undefined && items.length > 0 && <h3 className="section-label quick-open-label">{heading}</h3>}
          {items.map((item, index) => (
            <button
              key={keyOf(item)}
              type="button"
              className={cn('quick-open-row', index === selectedIndex && 'quick-open-row-selected')}
              {...rowProps(index)}
              onClick={() => onPick(item)}
            >
              {renderItem(item)}
            </button>
          ))}
          {items.length === 0 && <p className="panel-empty">{emptyText}</p>}
        </div>
      </div>
    </div>
  )
}
