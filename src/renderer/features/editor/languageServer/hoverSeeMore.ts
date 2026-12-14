import { ViewPlugin, type EditorView, type ViewUpdate } from '@codemirror/view'

const HOVER_SELECTOR = '.cm-lsp-hover-tooltip:not([data-see-more])'
const SHORT_HEIGHT_PX = 160

function showAll(body: HTMLElement, button: HTMLButtonElement): void {
  body.classList.remove('cm-hover-short')
  button.remove()
}

function shortenIfLong(tooltip: HTMLElement): void {
  tooltip.dataset.seeMore = ''
  if (tooltip.scrollHeight <= SHORT_HEIGHT_PX) {
    return
  }
  const body = document.createElement('div')
  body.className = 'cm-hover-body cm-hover-short'
  body.append(...tooltip.childNodes)
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'cm-hover-see-more'
  button.textContent = 'See more'
  button.addEventListener('click', () => showAll(body, button))
  tooltip.append(body, button)
}

function shortenNewHovers(view: EditorView): void {
  view.dom.querySelectorAll<HTMLElement>(HOVER_SELECTOR).forEach(shortenIfLong)
}

export const hoverSeeMore = ViewPlugin.fromClass(
  class {
    update(update: ViewUpdate): void {
      if (update.transactions.some((transaction) => transaction.effects.length > 0)) {
        update.view.requestMeasure({ read: () => null, write: () => shortenNewHovers(update.view) })
      }
    }
  }
)
