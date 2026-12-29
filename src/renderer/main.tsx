import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import '@xterm/xterm/css/xterm.css'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { installDiagnostics } from './diagnostics'
import { startFreezeReporter } from './freezeReporter'
import './styles/tokens.css'
import './styles/base.css'
import './styles/shell.css'
import './styles/motion.css'
import { reachStartupStep } from './startup/startupProgress'

reachStartupStep('Opening your workspace…', 75, 98)
installDiagnostics()
startFreezeReporter()

const rootElement = document.getElementById('root')
if (rootElement === null) {
  throw new Error('The #root element is missing from index.html')
}

createRoot(rootElement).render(<App />)
