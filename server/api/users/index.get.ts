import { prisma } from '../../utils/prisma'
import { requireRole } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireRole(event, ['ADMIN'])
  const users = await prisma.user.findMany({
    orderBy: { id: 'asc' },
    select: { id: true, username: true, name: true, role: true, active: true, createdAt: true },
  })
  return users
})
