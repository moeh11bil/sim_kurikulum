import { prisma } from '../../utils/prisma'
import { ensureDataEditable } from '../../utils/verificationGuard'
import { resolveYear } from '../../utils/years'
import { buildDefaultPrograms } from '../../utils/programDefaults'
import { requireRole } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireRole(event, ['KURIKULUM'])
  await ensureDataEditable(event)
  const year = await resolveYear(event, { requireActive: true })
  const defaults = buildDefaultPrograms(year.tahunAjaran).map((program) => ({
    ...program,
    tahunAjaranId: year.id,
  }))

  await prisma.$transaction([
    prisma.programKerja.deleteMany({ where: { tahunAjaranId: year.id } }),
    prisma.programKerja.createMany({ data: defaults }),
  ])

  return prisma.programKerja.findMany({
    where: { tahunAjaranId: year.id },
    orderBy: [{ urutan: 'asc' }, { id: 'asc' }],
  })
})
