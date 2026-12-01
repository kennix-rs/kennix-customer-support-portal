import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { Role } from '../types'

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))

/**
 * The preview runs on a demo clock that starts at Monday 16 Nov 2026, 10:00 IST (the same as the other
 * previews) and moves forward with real time. On the backend (VITE_DATA_MODE=api) it is the real time.
 */
export const REFERENCE_NOW = new Date('2026-11-16T10:00:00+05:30')
const pageLoadedAt = Date.now()
const REAL_TIME = import.meta.env.VITE_DATA_MODE === 'api'
export function now() {
  return REAL_TIME ? new Date() : new Date(REFERENCE_NOW.getTime() + (Date.now() - pageLoadedAt))
}

export function formatDate(value?: string | null, includeTime = true) {
  if (!value) return '—'
  const date = new Date(value.length === 10 ? `${value}T12:00:00+05:30` : value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
    ...(includeTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  }).format(date)
}

export function formatINR(amount: number) {
  if (amount >= 1_00_00_000) return `₹${(amount / 1_00_00_000).toFixed(2).replace(/\.?0+$/, '')} Cr`
  if (amount >= 1_00_000) return `₹${(amount / 1_00_000).toFixed(2).replace(/\.?0+$/, '')} L`
  return `₹${amount.toLocaleString('en-IN')}`
}

/** IST calendar day (YYYY-MM-DD). */
export function today(at: Date = now()) {
  return new Date(at.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10)
}

export function toLocalInput(value?: string | null) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Date(date.getTime() + 5.5 * 3600_000).toISOString().slice(0, 16)
}
/** A datetime-local value, read as IST. */
export function fromLocalInput(value: string) {
  return value ? new Date(`${value}:00+05:30`).toISOString() : ''
}

export function roleLabel(role: Role) {
  return ({ executive: 'CSM Executive', team_leader: 'CSM Team Leader', manager: 'Customer Support Manager' } as const)[role]
}

export const canManage = (role: Role) => role === 'team_leader' || role === 'manager'

let sequence = 0
export function makeId(prefix: string) {
  sequence += 1
  return `${prefix}-${Date.now().toString(36)}${sequence.toString(36)}`
}

/** Excel export: a CSV file Excel opens directly. */
export function downloadCsv(fileName: string, rows: (string | number)[][]) {
  const escape = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`
  const blob = new Blob(['﻿' + rows.map(row => row.map(escape).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}
