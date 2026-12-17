import { prisma } from '../../utils/prisma'
import { requireAuth } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireAuth(event)

  const years = await prisma.tahunAjaran.findMany({
    orderBy: { id: 'desc' },
    include: {
      _count: { select: { programs: true } },
      verifications: { select: { status: true } },
    },
  })

  return {
    years: years.map((year) => ({
      id: year.id,
      tahunAjaran: year.tahunAjaran,
      label: year.label,
      isActive: year.isActive,
      programCount: year._count.programs,
      verificationStatus: year.verifications[0]?.status ?? 'DRAFT',
      updatedAt: year.updatedAt,
    })),
  }
})
