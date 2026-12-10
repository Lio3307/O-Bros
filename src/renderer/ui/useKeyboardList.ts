import { useEffect, useRef, useState, type MouseEvent } from 'react'

const ROW_ATTRIBUTE = 'data-list-row'

function scrollRowIntoList(list: HTMLElement, index: number): void {
  if (index === 0) {
    list.scrollTop = 0
    return
  }
  const row = list.querySelector(`[${ROW_ATTRIBUTE}="${index}"]`)
  if (row === null) {
    return
  }
  const listBox = list.getBoundingClientRect()
  const rowBox = row.getBoundingClientRect()
  if (rowBox.top < listBox.top) {
    list.scrollTop -= listBox.top - rowBox.top
  } else if (rowBox.bottom > listBox.bottom) {
    list.scrollTop += rowBox.bottom - listBox.bottom
  }
}

function pointerMoved(event: MouseEvent): boolean {
  return event.movementX !== 0 || event.movementY !== 0
}

export function useKeyboardList(initialIndex = 0) {
  const listRef = useRef<HTMLDivElement>(null)
  const [selectedIndex, setSelectedIndex] = useState(initialIndex)
  const indexToShow = useRef<number | null>(initialIndex)

  useEffect(() => {
    const list = listRef.current
    if (list !== null && indexToShow.current !== null) {
      scrollRowIntoList(list, indexToShow.current)
      indexToShow.current = null
    }
  })

  function selectAndShow(index: number): void {
    indexToShow.current = index
    setSelectedIndex(index)
  }

  function rowProps(index: number) {
    return {
      [ROW_ATTRIBUTE]: index,
      onMouseMove: (event: MouseEvent) => {
        if (pointerMoved(event)) {
          setSelectedIndex(index)
        }
      }
    }
  }

  return { listRef, selectedIndex, selectAndShow, rowProps }
}
