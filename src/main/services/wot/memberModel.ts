import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { programOf } from '../../../shared/agentLaunchers'
import { modelFromArguments, modelFromCodexConfig } from '../../../shared/agentModel'

const CODEX_PROGRAM = 'codex'
const CODEX_CONFIG_FILE = 'config.toml'

async function codexConfigModel(environment: Record<string, string>): Promise<string | null> {
  const codexHome = environment.CODEX_HOME ?? join(homedir(), '.codex')
  try {
    return modelFromCodexConfig(await readFile(join(codexHome, CODEX_CONFIG_FILE), 'utf8'))
  } catch {
    return null
  }
}

export async function configuredModel(command: string, agentArgs: string[], environment: Record<string, string>): Promise<string | null> {
  const fromArguments = modelFromArguments([...command.split(' '), ...agentArgs])
  if (fromArguments !== null || programOf(command).toLowerCase() !== CODEX_PROGRAM) {
    return fromArguments
  }
  return codexConfigModel(environment)
}
