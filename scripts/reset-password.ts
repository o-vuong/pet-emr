import { text } from 'node:stream/consumers'
import pg from 'pg'
import { hashPassword, verifyPassword } from '../src/server/password'

async function main() {
  const email = (process.argv[2] ?? '').trim().toLowerCase()
  const password = await text(process.stdin)
  if (password.length < 8 || password.length > 200) throw new Error('Use 8 to 200 characters.')

  const db = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await db.connect()
  try {
    const { rows } = await db.query<{ id: string; email: string }>('select id, email from "User" where $1 = \'\' or email = $1 limit 2', [email])
    const user = rows[0]
    if (!user) throw new Error(email ? 'No account has that email.' : 'This database has no accounts.')
    if (rows.length > 1) throw new Error('There is more than one account. Run it again with the email at the end.')

    await db.query('begin')
    await db.query('update "User" set "passwordHash" = $1, "updatedAt" = now() where id = $2', [await hashPassword(password), user.id])
    await db.query('delete from "Session" where "userId" = $1', [user.id])
    const saved = await db.query<{ passwordHash: string }>('select "passwordHash" from "User" where id = $1', [user.id])
    if (!(await verifyPassword(password, saved.rows[0]?.passwordHash ?? ''))) throw new Error('The saved password did not check out.')
    await db.query('commit')
    console.log(`Done. New password set for ${user.email}. Sign in again on every device.`)
  } finally {
    await db.end() // Closing without a commit undoes everything.
  }
}

main().catch((err: unknown) => {
  const code = err instanceof Error && 'code' in err ? err.code : ''
  console.error(`Stopped, nothing changed: ${code === '42P01' ? 'this is not the pet app database.' : err instanceof Error ? err.message : String(err)}`)
  process.exitCode = 1
})
