import { prisma } from '../../utils/prisma'
import { requireRole } from '../../utils/auth'
import { buildDefaultPrograms, buildPeriodeLabel } from '../../utils/programDefaults'

function yearResponse(year: { id: number; tahunAjaran: string; label: string; isActive: boolean }, programCount: number) {
  return { ...year, programCount, verificationStatus: 'DRAFT' }
}

export default defineEventHandler(async (event) => {
  await requireRole(event, ['ADMIN'])
  const body = await readBody(event)
  const tahunAjaran = String(body.tahunAjaran || '').trim()
  const match = /^(\d{4})\/(\d{4})$/.exec(tahunAjaran)

  if (!match || Number(match[2]) !== Number(match[1]) + 1) {
    throw createError({ statusCode: 400, statusMessage: 'Format tahun ajaran harus 2027/2028' })
  }

  const duplicate = await prisma.tahunAjaran.findUnique({ where: { tahunAjaran } })
  if (duplicate) {
    throw createError({ statusCode: 409, statusMessage: `TA ${tahunAjaran} sudah ada` })
  }

  const result = await prisma.$transaction(async (tx) => {
    const previous = await tx.tahunAjaran.findFirst({ orderBy: { id: 'desc' } })
    const previousSetting = previous
      ? await tx.schoolSetting.findUnique({ where: { tahunAjaranId: previous.id } })
      : null

    await tx.tahunAjaran.updateMany({ data: { isActive: false } })

    const year = await tx.tahunAjaran.create({
      data: {
        tahunAjaran,
        label: buildPeriodeLabel(tahunAjaran),
        isActive: true,
      },
    })

    await tx.reportVerification.create({
      data: {
        tahunAjaranId: year.id,
        status: 'DRAFT',
        isVerified: false,
        requestedBy: '',
        verifiedBy: '',
        note: '',
      },
    })

    await tx.schoolSetting.create({
      data: {
        tahunAjaranId: year.id,
        namaMadrasah: previousSetting?.namaMadrasah ?? 'MA Al Ikhlas Kabupaten Karawang',
        periode: buildPeriodeLabel(tahunAjaran),
        regulasi: previousSetting?.regulasi ?? 'Permendikdasmen Nomor 11 Tahun 2025 tentang Pemenuhan Beban Kerja Guru',
        kepalaMadrasah: previousSetting?.kepalaMadrasah ?? 'Deden Rahmat Yusuf, S.Pd.I.',
        nipKepalaMadrasah: previousSetting?.nipKepalaMadrasah ?? '',
        wakasekKurikulum: previousSetting?.wakasekKurikulum ?? 'Saanan, M.Pd.',
        nipWakasekKurikulum: previousSetting?.nipWakasekKurikulum ?? '',
      },
    })

    const defaults = buildDefaultPrograms(tahunAjaran).map((program) => ({
      ...program,
      tahunAjaranId: year.id,
    }))
    await tx.programKerja.createMany({ data: defaults })

    return year
  })

  return yearResponse(result, buildDefaultPrograms(tahunAjaran).length)
})
