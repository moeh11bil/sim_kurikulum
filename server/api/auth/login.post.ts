import { prisma } from '../../utils/prisma'
import { createSession, setSessionCookie, verifyPassword } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const username = String(body.username || '').trim()
  const password = String(body.password || '')

  if (!username || !password) {
    throw createError({ statusCode: 400, statusMessage: 'Username dan password wajib diisi' })
  }

  const user = await prisma.user.findUnique({ where: { username } })
  if (!user || !user.active || !verifyPassword(password, user.password)) {
    throw createError({ statusCode: 401, statusMessage: 'Username atau password salah' })
  }

  const session = await createSession(user.id)
  setSessionCookie(event, session.id, session.expiresAt)

  return { id: user.id, username: user.username, name: user.name, role: user.role }
})
