import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
import { prisma } from './prisma'

export type AuthUser = {
  id: number
  username: string
  name: string
  role: 'ADMIN' | 'KURIKULUM' | 'KEPALA_MADRASAH'
  active: boolean
}

const SESSION_COOKIE = 'sim_session'
const SESSION_DAYS = 7

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const hashed = scryptSync(password, salt, 64).toString('hex')
  try {
    return timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(hashed, 'hex'))
  } catch {
    return false
  }
}

export async function createSession(userId: number) {
  const id = randomUUID()
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000)
  await prisma.session.create({ data: { id, userId, expiresAt } })
  return { id, expiresAt }
}

export function setSessionCookie(event: H3Event, sessionId: string, expiresAt: Date) {
  setCookie(event, SESSION_COOKIE, sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
    secure: false,
  })
}

export function clearSessionCookie(event: H3Event) {
  deleteCookie(event, SESSION_COOKIE, { path: '/' })
}

export async function getAuthUser(event: H3Event): Promise<AuthUser | null> {
  const sessionId = getCookie(event, SESSION_COOKIE)
  if (!sessionId) return null
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: { user: true },
  })
  if (!session) return null
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: sessionId } }).catch(() => {})
    clearSessionCookie(event)
    return null
  }
  if (!session.user.active) return null
  const { id, username, name, role, active } = session.user
  return { id, username, name, role, active }
}

export async function requireAuth(event: H3Event): Promise<AuthUser> {
  const user = await getAuthUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Silakan login terlebih dahulu' })
  return user
}

export async function requireRole(event: H3Event, roles: AuthUser['role'][]): Promise<AuthUser> {
  const user = await requireAuth(event)
  if (!roles.includes(user.role)) {
    throw createError({ statusCode: 403, statusMessage: 'Anda tidak memiliki akses' })
  }
  return user
}
