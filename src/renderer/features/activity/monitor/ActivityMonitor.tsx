import { Activity } from 'lucide-react'
import { activityByHour, summarizeToday, timeByAgent } from '../../../../shared/activityStats'
import { useAgentStatusStore } from '../../../state/agentStatusStore'
import { StatusDot } from '../../../ui/atoms/StatusDot'
import { LoadingText } from '../../../ui/molecules/LoadingText'
import { useNow } from '../../../ui/helpers/useNow'
import { useActivityFeed } from '../useActivityFeed'
import { AgentTimeBars } from './AgentTimeBars'
import { HourlyChart } from './HourlyChart'
import { LiveAgentCards } from './LiveAgentCards'
import { LocalServers } from './LocalServers'
import { shownStateOf } from './shownAgentState'
import { TodayTiles } from './TodayTiles'
import { useLiveAgents } from './useLiveAgents'
import './activityMonitor.css'

const REFRESH_MS = 30_000

function RunningSummary({ running, working, waiting }: { running: number; working: number; waiting: number }) {
  return (
    <span className="monitor-pulse">
      <StatusDot tone={working > 0 ? 'info' : 'neutral'} isPulsing={working > 0} />
      {running === 0
        ? 'No agents running'
        : `${running} running · ${working} working${waiting > 0 ? ` · ${waiting} waiting for you` : ''}`}
    </span>
  )
}

export function ActivityMonitor() {
  const entries = useActivityFeed() ?? []
  const live = useLiveAgents()
  const now = useNow(REFRESH_MS)
  const liveAgents = live ?? []
  const statuses = useAgentStatusStore((state) => state.statuses)
  const shownStates = liveAgents.map((agent) => shownStateOf(agent, statuses[agent.paneId], Date.now()))

  return (
    <div className="activity-monitor">
      <header className="monitor-header">
        <span className="monitor-title">
          <Activity size={18} /> Agent monitor
        </span>
        <RunningSummary
          running={liveAgents.length}
          working={shownStates.filter((state) => state === 'working').length}
          waiting={shownStates.filter((state) => state === 'waiting').length}
        />
      </header>

      <section className="monitor-section">
        <h2 className="monitor-section-title">Running now</h2>
        {live === null ? <p className="monitor-empty"><LoadingText text="Looking for running agents…" /></p> : <LiveAgentCards agents={liveAgents} />}
      </section>

      <LocalServers />

      <section className="monitor-section">
        <h2 className="monitor-section-title">Today</h2>
        <TodayTiles summary={summarizeToday(entries, liveAgents, now)} />
      </section>

      <div className="monitor-columns">
        <HourlyChart hours={activityByHour(entries, now)} currentHour={new Date(now).getHours()} />
        <AgentTimeBars agents={timeByAgent(entries, liveAgents, now)} />
      </div>

    </div>
  )
}
