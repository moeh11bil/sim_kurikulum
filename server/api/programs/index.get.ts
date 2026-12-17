import { prisma } from '../../utils/prisma'
import { requireAuth } from '../../utils/auth'
import { resolveYear } from '../../utils/years'
import { buildDefaultPrograms } from '../../utils/programDefaults'

export default defineEventHandler(async (event) => {
  await requireAuth(event)
  const year = await resolveYear(event)

  let programs = await prisma.programKerja.findMany({
    where: { tahunAjaranId: year.id },
    orderBy: [{ urutan: 'asc' }, { id: 'asc' }],
  })

  if (programs.length === 0 && year.isActive) {
    await prisma.programKerja.createMany({
      data: buildDefaultPrograms(year.tahunAjaran).map((program) => ({
        ...program,
        tahunAjaranId: year.id,
      })),
    })
    programs = await prisma.programKerja.findMany({
      where: { tahunAjaranId: year.id },
      orderBy: [{ urutan: 'asc' }, { id: 'asc' }],
    })
  }

  return programs
})
