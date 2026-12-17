import { prisma } from '../../utils/prisma'
import { requireRole } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const admin = await requireRole(event, ['ADMIN'])
  const id = Number(getRouterParam(event, 'id'))
  if (!id) throw createError({ statusCode: 400, statusMessage: 'ID tidak valid' })
  if (id === admin.id) throw createError({ statusCode: 400, statusMessage: 'Tidak bisa menghapus akun sendiri' })

  await prisma.user.delete({ where: { id } })
  return { ok: true }
})
