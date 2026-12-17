import { prisma } from '../../utils/prisma'
import { requireAuth } from '../../utils/auth'
import { resolveYear } from '../../utils/years'

export default defineEventHandler(async (event) => {
  await requireAuth(event)
  const year = await resolveYear(event)

  let ver = await prisma.reportVerification.findUnique({ where: { tahunAjaranId: year.id } })
  if (!ver) {
    ver = await prisma.reportVerification.create({
      data: {
        tahunAjaranId: year.id,
        isVerified: false,
        verifiedBy: '',
        note: '',
        status: 'DRAFT',
      },
    })
  }
  return ver
})
