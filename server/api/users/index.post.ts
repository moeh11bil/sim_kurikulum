import { prisma } from '../../utils/prisma'
import { hashPassword, requireRole } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireRole(event, ['ADMIN'])
  const body = await readBody(event)
  const username = String(body.username || '').trim()
  const name = String(body.name || '').trim()
  const password = String(body.password || '')
  const role = String(body.role || '')

  if (!username || !name || !password || !role) {
    throw createError({ statusCode: 400, statusMessage: 'Semua field wajib diisi' })
  }
  if (!['ADMIN', 'KURIKULUM', 'KEPALA_MADRASAH'].includes(role)) {
    throw createError({ statusCode: 400, statusMessage: 'Role tidak valid' })
  }
  if (password.length < 6) {
    throw createError({ statusCode: 400, statusMessage: 'Password minimal 6 karakter' })
  }

  const exists = await prisma.user.findUnique({ where: { username } })
  if (exists) throw createError({ statusCode: 400, statusMessage: 'Username sudah digunakan' })

  const user = await prisma.user.create({
    data: { username, name, password: hashPassword(password), role: role as any, active: true },
    select: { id: true, username: true, name: true, role: true, active: true, createdAt: true },
  })
  return user
})
