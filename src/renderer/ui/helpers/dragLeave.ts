import type { DragEvent } from 'react'

export function hasLeftElement(event: DragEvent): boolean {
  return !(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))
}
