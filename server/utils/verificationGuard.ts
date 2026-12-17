import type { H3Event } from 'h3'
import { prisma } from './prisma'
import { resolveYear } from './years'

export async function ensureDataEditable(event: H3Event) {
  const year = await resolveYear(event, { requireActive: true })
  const ver = await prisma.reportVerification.findUnique({ where: { tahunAjaranId: year.id } })
  if (ver && ver.status !== 'DRAFT') {
    throw createError({
      statusCode: 409,
      statusMessage: ver.status === 'SUBMITTED'
        ? 'Data dikunci karena laporan sedang menunggu verifikasi. Batalkan pengajuan untuk mengubah data.'
        : 'Data dikunci karena laporan sudah terverifikasi. Hubungi Kepala Madrasah untuk membatalkan verifikasi.',
    })
  }
}
