import { randomUUID } from 'node:crypto'
import { keepNewestActivity, readActivityList, type ActivityEntry, type NewActivity } from '../../../shared/activity'
import { IpcChannel } from '../../../shared/ipc'
import { createSavedList } from '../savedList'
import { sendToInterface } from '../wot/rendererBridge'

const savedActivity = createSavedList('activity.json', readActivityList, keepNewestActivity)

export function listActivity(): Promise<ActivityEntry[]> {
  return savedActivity.load()
}

export async function recordActivity(activity: NewActivity): Promise<void> {
  const entry: ActivityEntry = { id: randomUUID(), at: Date.now(), ...activity }
  await savedActivity.change((entries) => [...entries, entry])
  sendToInterface(IpcChannel.activityAdded, entry)
}
