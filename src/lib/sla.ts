/** The SLA clock (document §11): working hours Monday to Saturday, 09:30 to 18:30 IST (default). */
import type { Priority, SlaState } from '../types'
import { CATALOG } from './catalog'

const IST = 5.5 * 3600_000
const HOUR = 3600_000
const START = 9.5 * HOUR
const END = 18.5 * HOUR
export const DAY_HOURS = 9

/** Works on IST wall-clock milliseconds (UTC fields read as IST). */
function nextWorkingStart(wall: number): number {
  for (;;) {
    const date = new Date(wall)
    const midnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
    if (date.getUTCDay() !== 0) {
      if (wall < midnight + START) return midnight + START
      if (wall < midnight + END) return wall
    }
    wall = midnight + 24 * HOUR + START
  }
}

export function addWorkingHours(start: Date, hours: number): Date {
  let wall = nextWorkingStart(start.getTime() + IST)
  let remaining = hours * HOUR
  while (remaining > 0) {
    const date = new Date(wall)
    const end = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) + END
    if (remaining <= end - wall) return new Date(wall + remaining - IST)
    remaining -= end - wall
    wall = nextWorkingStart(end + 60_000)
  }
  return new Date(wall - IST)
}

export function dueDates(priority: Priority, opened: Date) {
  const rule = CATALOG.sla[priority]
  const response = rule.response_hours ? addWorkingHours(opened, rule.response_hours) : opened
  return { response, resolution: addWorkingHours(opened, rule.resolution_days * DAY_HOURS) }
}

/** Within SLA, Approaching deadline (75% of the time used), SLA breached, or Met SLA once finished. */
export function slaState(opened: string, due: string, finished: string | null, at: Date): SlaState {
  const start = new Date(opened).getTime()
  const end = finished ? new Date(finished).getTime() : at.getTime()
  const deadline = new Date(due).getTime()
  const used = Math.round((Math.max(0, end - start) / Math.max(deadline - start, 60_000)) * 100)
  const label = end > deadline ? 'SLA breached' : finished ? 'Met SLA' : used >= 75 ? 'Approaching deadline' : 'Within SLA'
  return { label, percent: Math.min(used, 100) }
}
