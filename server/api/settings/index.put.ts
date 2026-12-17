import { prisma } from '../../utils/prisma'
import { requireRole } from '../../utils/auth'
import { resolveYear } from '../../utils/years'

export default defineEventHandler(async (event) => {
  await requireRole(event, ['ADMIN'])
  const year = await resolveYear(event, { requireActive: true })
  const body = await readBody(event)
  const data = {
    namaMadrasah: String(body.namaMadrasah || '').trim(),
    periode: String(body.periode || '').trim(),
    regulasi: String(body.regulasi || '').trim(),
    kepalaMadrasah: String(body.kepalaMadrasah || '').trim(),
    nipKepalaMadrasah: String(body.nipKepalaMadrasah || '').trim(),
    wakasekKurikulum: String(body.wakasekKurikulum || '').trim(),
    nipWakasekKurikulum: String(body.nipWakasekKurikulum || '').trim(),
  }

  if (!data.namaMadrasah || !data.kepalaMadrasah || !data.wakasekKurikulum) {
    throw createError({ statusCode: 400, statusMessage: 'Nama madrasah, kepala madrasah, dan wakasek kurikulum wajib diisi' })
  }

  const setting = await prisma.schoolSetting.upsert({
    where: { tahunAjaranId: year.id },
    update: data,
    create: { tahunAjaranId: year.id, ...data },
  })
  return setting
})
