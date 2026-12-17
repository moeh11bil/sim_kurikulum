import { prisma } from '../../../utils/prisma'
import { requireRole } from '../../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireRole(event, ['ADMIN'])
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'ID tahun ajaran tidak valid' })
  }

  const year = await prisma.tahunAjaran.findUnique({ where: { id } })
  if (!year) {
    throw createError({ statusCode: 404, statusMessage: 'Tahun ajaran tidak ditemukan' })
  }

  await prisma.$transaction([
    prisma.tahunAjaran.updateMany({ data: { isActive: false } }),
    prisma.tahunAjaran.update({ where: { id }, data: { isActive: true } }),
  ])

  return { ...year, isActive: true }
})
