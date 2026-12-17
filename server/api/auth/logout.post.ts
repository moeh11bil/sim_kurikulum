import { prisma } from '../../utils/prisma'
import { clearSessionCookie } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const sessionId = getCookie(event, 'sim_session')
  if (sessionId) {
    await prisma.session.delete({ where: { id: sessionId } }).catch(() => {})
  }
  clearSessionCookie(event)
  return { ok: true }
})
