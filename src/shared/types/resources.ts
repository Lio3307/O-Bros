export interface ProcessUsage {
  cpuPercent: number
  workingSetBytes: number
  privateBytes: number
}

export interface TerminalResource extends ProcessUsage {
  paneId: string
}

export interface LanguageServerResource extends ProcessUsage {
  sessionId: string
  title: string
  rootPath: string
}

export interface ResourceSnapshot {
  total: ProcessUsage
  app: ProcessUsage
  terminals: TerminalResource[]
  languageServers: LanguageServerResource[]
}

export interface RunningTask {
  paneId: string
  program: string | null
  helpers: string[]
}

export interface ListeningPort {
  port: number
  pid: number
  processName: string
  paneId: string
}
