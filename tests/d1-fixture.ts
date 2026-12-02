import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { copyFile, mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { getPlatformProxy, unstable_readConfig, type PlatformProxy } from 'wrangler'
import { getDb, type CraneMailD1Database } from '../lib/db'
import * as schema from '../lib/db/schema'

const run = promisify(execFile)
const require = createRequire(import.meta.url)
const wrangler = join(dirname(require.resolve('wrangler/package.json')), 'bin/wrangler.js')
type DatabaseBindings = { DB: CraneMailD1Database['$client'] }

export async function createTestDatabase() {
  const config = await unstable_readConfig({ config: 'wrangler.jsonc' })
  const dbConfig = config.d1_databases.find(({ binding }: { binding: string }) => binding === 'DB')
  const migrationsDir = dbConfig?.migrations_dir
  if (!migrationsDir) throw new Error('Expected migrations_dir for the DB binding.')
  const migrations = (await readdir(migrationsDir)).filter(file => file.endsWith('.sql')).sort()

  const directory = await mkdtemp(join(tmpdir(), 'cranemail-test-d1-'))
  const state = join(directory, 'state')
  const configPath = join(directory, 'wrangler.jsonc')
  const migrationPath = join(directory, migrationsDir)
  let platform: PlatformProxy<DatabaseBindings>
  try {
    await mkdir(migrationPath, { recursive: true })
    await writeFile(configPath, JSON.stringify({
      name: 'cranemail-d1-test',
      compatibility_date: config.compatibility_date,
      d1_databases: [{
        binding: 'DB',
        database_name: 'cranemail-d1-test',
        database_id: randomUUID(),
        migrations_dir: migrationsDir,
        migrations_table: dbConfig?.migrations_table,
      }],
    }))
    platform = await getPlatformProxy<DatabaseBindings>({
      configPath,
      persist: { path: join(state, 'v3') },
      envFiles: [],
      remoteBindings: false,
    })
  } catch (error) {
    await rm(directory, { recursive: true, force: true })
    throw error
  }
  const contextKey = Symbol.for('__cloudflare-context__')
  Reflect.set(globalThis, contextKey, platform)
  const { DB: binding } = platform.env
  const db = getDb()

  async function migrate(limit = migrations.length) {
    // Copy only the selected migrations so tests can seed historical data before upgrading.
    await Promise.all(migrations.slice(0, limit).map(file =>
      copyFile(join(migrationsDir, file), join(migrationPath, file)),
    ))
    await run(process.execPath, [wrangler, 'd1', 'migrations', 'apply', 'DB', '--local',
      '--config', configPath, '--persist-to', state], {
      env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: directory },
    })
  }

  async function dispose() {
    Reflect.deleteProperty(globalThis, contextKey)
    try {
      await platform.dispose()
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  }

  return { ...schema, db, binding, migrate, dispose }
}
