import { prisma } from '../../utils/prisma'
import { requireAuth } from '../../utils/auth'
import { resolveYear } from '../../utils/years'
import { buildPeriodeLabel } from '../../utils/programDefaults'

export default defineEventHandler(async (event) => {
  await requireAuth(event)
  const year = await resolveYear(event)

  let setting = await prisma.schoolSetting.findUnique({ where: { tahunAjaranId: year.id } })
  if (!setting) {
    setting = await prisma.schoolSetting.create({
      data: {
        tahunAjaranId: year.id,
        periode: buildPeriodeLabel(year.tahunAjaran),
      },
    })
  }
  return setting
})
