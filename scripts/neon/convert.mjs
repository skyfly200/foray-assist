// Writes neon/migrations/ from supabase/migrations/. Nothing here connects to a database.
// Run: node scripts/neon/convert.mjs
//
// Neon's Data API keeps auth.uid() and the `authenticated` role, so the row-level
// security policies and RPC functions carry over. What differs:
//   - users live in neon_auth."user" (id, email, "emailVerified")
//   - the signed-out role is `anonymous`, not `anon`
//   - there is no `storage` schema: the bucket and its policies move to the server
//     (see neon/README.md)
//   - new tables are not granted to the signed-in role by default
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../..', import.meta.url))
const source = join(root, 'supabase/migrations')
const target = join(root, 'neon/migrations')

export const PREAMBLE = `-- Supabase grants new public tables to its API roles automatically; Neon does not.
-- Row-level security still decides which rows a signed-in user can touch, and the
-- later files revoke what must stay server-only. The signed-out role gets nothing.
grant usage on schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
`

export function convert(sql) {
  return sql
    // Storage statements have no Neon equivalent; each one ends at the first ";".
    .replace(/^(insert into storage\.buckets|create policy [^\n]* on storage\.objects|drop policy [^\n]* on storage\.objects)[\s\S]*?;[ \t]*\n/gm, '')
    .replace(/\bauth\.users\s*\(id\)/g, 'neon_auth."user" (id)')
    .replace(/\bauth\.users\b/g, 'neon_auth."user"')
    .replace(/\bu\.email_confirmed_at is not null\b/g, 'u."emailVerified"')
    .replace(/\banon\b/g, 'anonymous')
}

export function generate() {
  const files = { '00000000000000_grants.sql': PREAMBLE }
  for (const name of readdirSync(source).filter((f) => f.endsWith('.sql')).sort()) {
    files[name] = `-- Generated from supabase/migrations/${name} by scripts/neon/convert.mjs. Do not edit.\n`
      + convert(readFileSync(join(source, name), 'utf8'))
  }
  return files
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  rmSync(target, { recursive: true, force: true })
  mkdirSync(target, { recursive: true })
  for (const [name, sql] of Object.entries(generate())) writeFileSync(join(target, name), sql)
}
