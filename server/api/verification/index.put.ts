import { prisma } from '../../utils/prisma'
import { requireRole } from '../../utils/auth'
import { resolveYear } from '../../utils/years'

type Action = 'REQUEST' | 'WITHDRAW' | 'VERIFY' | 'RETURN' | 'UNVERIFY'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const action = String(body.action || '') as Action
  const note = String(body.note || '').trim()
  const year = await resolveYear(event, { requireActive: true })

  let ver = await prisma.reportVerification.findUnique({ where: { tahunAjaranId: year.id } })
  if (!ver) {
    ver = await prisma.reportVerification.create({ data: { tahunAjaranId: year.id } })
  }

  if (action === 'REQUEST') {
    const user = await requireRole(event, ['KURIKULUM'])
    ver = await prisma.reportVerification.update({
      where: { tahunAjaranId: year.id },
      data: {
        status: 'SUBMITTED',
        requestedBy: user.name,
        requestedAt: new Date(),
        verifiedBy: '',
        verifiedAt: null,
        isVerified: false,
        note,
      },
    })
    return ver
  }

  if (action === 'WITHDRAW') {
    await requireRole(event, ['KURIKULUM'])
    ver = await prisma.reportVerification.update({
      where: { tahunAjaranId: year.id },
      data: {
        status: 'DRAFT',
        requestedBy: '',
        requestedAt: null,
        verifiedBy: '',
        verifiedAt: null,
        isVerified: false,
        note,
      },
    })
    return ver
  }

  if (action === 'VERIFY') {
    if (ver.status !== 'SUBMITTED') {
      throw createError({ statusCode: 409, statusMessage: 'Laporan belum diajukan untuk verifikasi' })
    }
    const user = await requireRole(event, ['KEPALA_MADRASAH'])
    ver = await prisma.reportVerification.update({
      where: { tahunAjaranId: year.id },
      data: {
        status: 'VERIFIED',
        isVerified: true,
        verifiedBy: user.name,
        verifiedAt: new Date(),
        note,
      },
    })
    return ver
  }

  if (action === 'UNVERIFY') {
    await requireRole(event, ['KEPALA_MADRASAH'])
    ver = await prisma.reportVerification.update({
      where: { tahunAjaranId: year.id },
      data: {
        status: 'DRAFT',
        isVerified: false,
        verifiedBy: '',
        verifiedAt: null,
        note,
      },
    })
    return ver
  }

  if (action === 'RETURN') {
    if (ver.status !== 'SUBMITTED') {
      throw createError({ statusCode: 409, statusMessage: 'Hanya pengajuan yang bisa dikembalikan' })
    }
    await requireRole(event, ['KEPALA_MADRASAH'])
    ver = await prisma.reportVerification.update({
      where: { tahunAjaranId: year.id },
      data: {
        status: 'DRAFT',
        isVerified: false,
        verifiedBy: '',
        verifiedAt: null,
        note,
      },
    })
    return ver
  }

  throw createError({ statusCode: 400, statusMessage: 'Aksi verifikasi tidak dikenal' })
})
