import { stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { isPathInside } from '../../../shared/paths'
import type { DetectedAccount, ProviderId } from '../../../shared/types'
import { scanAccounts } from '../accountScanner'
import { readDirectoryIfExists } from '../fileSystem'
import { claudeFormat } from './claudeFormat'
import { codexFormat } from './codexFormat'
import { freebuffFormat } from './freebuffFormat'
import { geminiFormat } from './geminiFormat'
import { piFamilyFormat } from './piFormat'
import type { TranscriptFile, TranscriptFormat } from './transcriptFormat'

export interface SessionSource {
  format: TranscriptFormat
  account: DetectedAccount | null
  directory: string
}

export interface AccountSessionSource extends SessionSource {
  account: DetectedAccount
}

export interface SourceFile extends TranscriptFile {
  source: SessionSource
}

interface AgentFolder {
  format: TranscriptFormat
  agentFolder: () => string
}

const formatByProvider: Record<ProviderId, TranscriptFormat> = {
  claude: claudeFormat,
  codex: codexFormat
}

const AGENT_FOLDERS: AgentFolder[] = [
  { format: piFamilyFormat('pi'), agentFolder: () => process.env.PI_CODING_AGENT_DIR ?? join(homedir(), '.pi', 'agent') },
  { format: piFamilyFormat('omp'), agentFolder: () => join(homedir(), '.omp', 'agent') },
  { format: freebuffFormat, agentFolder: () => process.env.FREEBUFF_CONFIG_DIR ?? join(homedir(), '.config', 'manicode') },
  { format: geminiFormat, agentFolder: () => join(process.env.GEMINI_CLI_HOME ?? homedir(), '.gemini') }
]

async function listTranscriptFiles(directoryPath: string, format: TranscriptFormat, remainingDepth: number): Promise<TranscriptFile[]> {
  const entries = await readDirectoryIfExists(directoryPath)
  const nested = await Promise.all(
    entries.map(async (entry): Promise<TranscriptFile[]> => {
      const entryPath = join(directoryPath, entry.name)
      if (entry.isDirectory()) {
        return remainingDepth > 0 ? listTranscriptFiles(entryPath, format, remainingDepth - 1) : []
      }
      if (!format.isTranscriptFile(entry.name)) {
        return []
      }
      const info = await stat(entryPath)
      return [{ filePath: entryPath, sizeBytes: info.size, modifiedAt: info.mtimeMs }]
    })
  )
  return nested.flat()
}

export async function readSessionSources(): Promise<AccountSessionSource[]> {
  const accounts = await scanAccounts()
  return accounts.map((account) => {
    const format = formatByProvider[account.provider]
    return { format, account, directory: join(account.configDir, format.transcriptsFolderName) }
  })
}

export function readAgentFolderSources(): SessionSource[] {
  return AGENT_FOLDERS.map(({ format, agentFolder }) => ({ format, account: null, directory: join(agentFolder(), format.transcriptsFolderName) }))
}

export async function readAllSessionSources(): Promise<SessionSource[]> {
  return [...(await readSessionSources()), ...readAgentFolderSources()]
}

export async function listSourceFiles(sources: SessionSource[]): Promise<SourceFile[]> {
  const perSource = await Promise.all(
    sources.map(async (source) => {
      const files = await listTranscriptFiles(source.directory, source.format, source.format.folderDepthToTranscripts)
      return files.map((file) => ({ ...file, source }))
    })
  )
  return perSource.flat()
}

export function findSourceOf(sources: SessionSource[], filePath: string): SessionSource {
  const source = sources.find(
    (candidate) => candidate.format.isTranscriptFile(basename(filePath)) && isPathInside(resolve(filePath), resolve(candidate.directory))
  )
  if (source === undefined) {
    throw new Error(`Not a known session file: ${filePath}`)
  }
  return source
}
