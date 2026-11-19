import { BrowserWindow, shell } from 'electron'
import type { WindowColors } from '../shared/appearance'
import { join } from 'node:path'
import { devServerUrl, isRunningFromSource } from './runMode'
import { writeLog } from './services/logging/logFile'
import { loadWindowColors } from './windowColors'
import { showWithSavedState } from './windowState'

const TITLE_BAR_HEIGHT = 36
const DEFAULT_COLORS: WindowColors = { window: '#000000', titleBar: '#0B0B0B', symbols: '#EDEDED' }
const WEB_PROTOCOLS = ['https:', 'http:']
const DEFAULT_SIZE = { width: 1440, height: 900 }
const MINIMUM_SIZE = { width: 900, height: 560 }

function isWebLink(url: string): boolean {
  try {
    return WEB_PROTOCOLS.includes(new URL(url).protocol)
  } catch {
    return false
  }
}

export function paintWindow(window: BrowserWindow, colors: WindowColors): void {
  window.setBackgroundColor(colors.window)
  if (process.platform === 'win32') {
    window.setTitleBarOverlay({ color: colors.titleBar, symbolColor: colors.symbols, height: TITLE_BAR_HEIGHT })
  }
}

export function createMainWindow(): BrowserWindow {
  const colors = loadWindowColors() ?? DEFAULT_COLORS
  const window = new BrowserWindow({
    ...DEFAULT_SIZE,
    show: false,
    minWidth: MINIMUM_SIZE.width,
    minHeight: MINIMUM_SIZE.height,
    backgroundColor: colors.window,
    icon: join(__dirname, '../../resources/logo.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: colors.titleBar, symbolColor: colors.symbols, height: TITLE_BAR_HEIGHT },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: isRunningFromSource()
    }
  })

  showWithSavedState(window, MINIMUM_SIZE)

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (isWebLink(url)) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })
  window.webContents.on('will-navigate', (event, url) => {
    if (url !== window.webContents.getURL()) {
      event.preventDefault()
    }
  })
  window.webContents.on('render-process-gone', (_event, details) => {
    writeLog('error', 'The interface process stopped: ' + details.reason)
  })

  const sourceUrl = devServerUrl()
  if (sourceUrl !== null) {
    void window.loadURL(sourceUrl)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return window
}
