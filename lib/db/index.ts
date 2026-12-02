import { getCloudflareContext } from '@opennextjs/cloudflare'
import { drizzle } from 'drizzle-orm/d1'

export function getDb() {
  const { env: { DB } } = getCloudflareContext()
  if (!DB) throw new Error('The D1 DB binding is required.')
  return drizzle(DB)
}

export type CraneMailD1Database = ReturnType<typeof getDb>
export * from './schema'
