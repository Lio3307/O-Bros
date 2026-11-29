import { errorMessageOf } from '../shared/errorText'
import { app } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { WindowColors } from '../shared/appearance'
import { isHexColor } from '../shared/hexColor'
import { isRecord } from '../shared/isRecord'
import { writeLog } from './services/logging/logFile'

const COLORS_FILE_NAME = 'window-colors.json'

let lastSaved = ''

function colorsFilePath(): string {
  return join(app.getPath('userData'), COLORS_FILE_NAME)
}

export function parseWindowColors(value: unknown): WindowColors | null {
  if (!isRecord(value) || !isHexColor(value.window) || !isHexColor(value.titleBar) || !isHexColor(value.symbols)) {
    return null
  }
  return { window: value.window, titleBar: value.titleBar, symbols: value.symbols }
}

export function loadWindowColors(): WindowColors | null {
  try {
    return parseWindowColors(JSON.parse(readFileSync(colorsFilePath(), 'utf8')))
  } catch {
    return null
  }
}

export function saveWindowColors(colors: WindowColors): void {
  const text = JSON.stringify(colors)
  if (text === lastSaved) {
    return
  }
  lastSaved = text
  try {
    writeFileSync(colorsFilePath(), text, 'utf8')
  } catch (error) {
    writeLog('error', `Could not save the window colors: ${errorMessageOf(error)}`)
  }
}
