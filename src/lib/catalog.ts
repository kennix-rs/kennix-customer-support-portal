/**
 * The CSM document's lists (request types, categories with their departments, priorities and SLA,
 * statuses, escalation levels, channels). Exported from the backend (`kennix/support/catalog.py`) with
 * the demo, so both sides route and time tickets the same way.
 */
import demo from '../data/demo.json'
import type { Catalog } from '../types'

export const CATALOG = demo.catalog as unknown as Catalog

export const categoryOf = (name: string) => CATALOG.categories.find(item => item.name === name)

export const OPEN_STATUSES = CATALOG.statuses.map(item => item.status).filter(status => status !== 'Closed')
