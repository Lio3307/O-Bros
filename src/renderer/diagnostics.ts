import { errorStackOf } from '../shared/errorText'
import { setHiddenErrorReporter } from '../shared/friendlyError'

export function installDiagnostics(): void {
  window.addEventListener('error', (event) => {
    window.api.app.log('error', 'Script error: ' + errorStackOf(event.error ?? event.message))
  })
  window.addEventListener('unhandledrejection', (event) => {
    window.api.app.log('error', 'Unhandled rejection: ' + errorStackOf(event.reason))
  })
  setHiddenErrorReporter((rawMessage) => {
    window.api.app.log('warning', 'An error was hidden behind a friendly message: ' + rawMessage)
  })
}
