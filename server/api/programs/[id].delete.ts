import { prisma } from '../../utils/prisma'
import { ensureDataEditable } from '../../utils/verificationGuard'
import { resolveYear } from '../../utils/years'
import { requireRole } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireRole(event, ['KURIKULUM'])
  await ensureDataEditable(event)
  const year = await resolveYear(event, { requireActive: true })
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'ID tidak valid' })
  }

  const existing = await prisma.programKerja.findFirst({
    where: { id, tahunAjaranId: year.id },
  })
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'Program tidak ditemukan pada tahun ajaran ini' })
  }

  await prisma.programKerja.delete({ where: { id } })
  return { ok: true }
})
