import { create } from 'zustand'
import { DEFAULT_AGENT_HOST_POLICY, readAgentGitPolicy, type AgentGitPolicy } from '../../shared/agentGitPolicy'
import { readStored, writeStored } from './browserStorage'

export const SCROLLBACK_CHOICES = [1000, 2000, 5000, 10000]

const DEFAULT_SCROLLBACK = 2000
const SCROLLBACK_KEY = 'o-bros.terminalScrollback'
const NOTIFY_KEY = 'o-bros.notifyWhenFinished'
const AGENT_GIT_KEY = 'o-bros.agentGitPolicy'
const AGENT_HOST_KEY = 'o-bros.agentHostPolicy'
const GPU_KEY = 'o-bros.terminalGpuRendering'
const AFTER_RESTART_KEY = 'o-bros.agentsAfterRestart'

export type AfterRestart = 'ask' | 'resume' | 'plain'

export const AFTER_RESTART_CHOICES: AfterRestart[] = ['ask', 'resume', 'plain']

function loadAfterRestart(): AfterRestart {
  const saved = readStored(AFTER_RESTART_KEY)
  return AFTER_RESTART_CHOICES.find((choice) => choice === saved) ?? 'ask'
}

interface TerminalSettingsState {
  scrollback: number
  notifyWhenFinished: boolean
  agentGitPolicy: AgentGitPolicy
  agentHostPolicy: AgentGitPolicy
  useGpuRendering: boolean
  afterRestart: AfterRestart
  setAfterRestart: (choice: AfterRestart) => void
  setScrollback: (lines: number) => void
  setNotifyWhenFinished: (isEnabled: boolean) => void
  setAgentGitPolicy: (policy: AgentGitPolicy) => void
  setAgentHostPolicy: (policy: AgentGitPolicy) => void
  setUseGpuRendering: (isEnabled: boolean) => void
}

function loadScrollback(): number {
  const saved = Number(readStored(SCROLLBACK_KEY))
  return SCROLLBACK_CHOICES.includes(saved) ? saved : DEFAULT_SCROLLBACK
}

export const useTerminalSettingsStore = create<TerminalSettingsState>()((set) => ({
  scrollback: loadScrollback(),
  notifyWhenFinished: readStored(NOTIFY_KEY) !== 'false',
  agentGitPolicy: readAgentGitPolicy(readStored(AGENT_GIT_KEY)),
  agentHostPolicy: readAgentGitPolicy(readStored(AGENT_HOST_KEY), DEFAULT_AGENT_HOST_POLICY),
  useGpuRendering: readStored(GPU_KEY) !== 'false',
  afterRestart: loadAfterRestart(),

  setAfterRestart: (afterRestart) => {
    writeStored(AFTER_RESTART_KEY, afterRestart)
    set({ afterRestart })
  },

  setScrollback: (scrollback) => {
    writeStored(SCROLLBACK_KEY, String(scrollback))
    set({ scrollback })
  },

  setNotifyWhenFinished: (notifyWhenFinished) => {
    writeStored(NOTIFY_KEY, String(notifyWhenFinished))
    set({ notifyWhenFinished })
  },

  setAgentGitPolicy: (agentGitPolicy) => {
    writeStored(AGENT_GIT_KEY, agentGitPolicy)
    set({ agentGitPolicy })
  },

  setAgentHostPolicy: (agentHostPolicy) => {
    writeStored(AGENT_HOST_KEY, agentHostPolicy)
    set({ agentHostPolicy })
  },

  setUseGpuRendering: (useGpuRendering) => {
    writeStored(GPU_KEY, String(useGpuRendering))
    set({ useGpuRendering })
  }
}))
