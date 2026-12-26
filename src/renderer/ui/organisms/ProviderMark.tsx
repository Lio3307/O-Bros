import type { HistoryAgent } from '../../../shared/types'
import { AgentIcon } from './AgentIcon'

interface ProviderMarkProps {
  provider: HistoryAgent
  size?: number
}

export function ProviderMark({ provider, size = 14 }: ProviderMarkProps) {
  return <AgentIcon command={provider} size={size} />
}
