import { BrowserWindow, ipcMain } from 'electron'
import { IpcChannel } from '../../shared/ipc'
import { chooseWallpaper, loadWallpaper, removeWallpaper } from '../services/appearance/wallpaper'
import { paintWindow } from '../window'
import { parseWindowColors, saveWindowColors } from '../windowColors'
import { readWarpThemes } from '../services/appearance/warpThemes'

export function registerAppearanceIpc(): void {
  ipcMain.handle(IpcChannel.appearanceLoadWallpaper, () => loadWallpaper())
  ipcMain.handle(IpcChannel.appearanceChooseWallpaper, (event) => chooseWallpaper(BrowserWindow.fromWebContents(event.sender)))
  ipcMain.handle(IpcChannel.appearanceRemoveWallpaper, () => removeWallpaper())
  ipcMain.handle(IpcChannel.appearanceSetWindowColors, (event, value: unknown) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    const colors = parseWindowColors(value)
    if (window !== null && colors !== null) {
      paintWindow(window, colors)
      saveWindowColors(colors)
    }
  })
  ipcMain.handle(IpcChannel.appearanceReadWarpThemes, () => readWarpThemes())
}
