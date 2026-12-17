import { prisma } from '../../utils/prisma'
import { hashPassword, requireRole } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const admin = await requireRole(event, ['ADMIN'])
  const id = Number(getRouterParam(event, 'id'))
  if (!id) throw createError({ statusCode: 400, statusMessage: 'ID tidak valid' })

  const body = await readBody(event)
  const data: any = {}
  if (body.name !== undefined) data.name = String(body.name).trim()
  if (body.username !== undefined) data.username = String(body.username).trim()
  if (body.role !== undefined) {
    const role = String(body.role)
    if (!['ADMIN', 'KURIKULUM', 'KEPALA_MADRASAH'].includes(role)) throw createError({ statusCode: 400, statusMessage: 'Role tidak valid' })
    data.role = role
  }
  if (body.active !== undefined) data.active = Boolean(body.active)
  if (body.password) {
    const password = String(body.password)
    if (password.length < 6) throw createError({ statusCode: 400, statusMessage: 'Password minimal 6 karakter' })
    data.password = hashPassword(password)
  }

  // Prevent admin from disabling/demoting self accidentally
  if (id === admin.id && (data.active === false || (data.role && data.role !== 'ADMIN'))) {
    throw createError({ statusCode: 400, statusMessage: 'Tidak bisa menonaktifkan atau mengubah role akun sendiri' })
  }

  const user = await prisma.user.update({
    where: { id },
    data,
    select: { id: true, username: true, name: true, role: true, active: true, createdAt: true },
  })
  return user
})
