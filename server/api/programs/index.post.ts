import { prisma } from '../../utils/prisma'
import { ensureDataEditable } from '../../utils/verificationGuard'
import { resolveYear } from '../../utils/years'
import { formatMonthsLabel, MONTHS } from '../../utils/programDefaults'
import { requireRole } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireRole(event, ['KURIKULUM'])
  await ensureDataEditable(event)
  const year = await resolveYear(event, { requireActive: true })
  const body = await readBody(event)

  const nama = String(body.nama || '').trim()
  const kegiatan = String(body.kegiatan || '').trim()
  const targetLuaran = String(body.targetLuaran || '').trim()
  const pj = String(body.pj || '').trim()
  const buktiFisik = String(body.buktiFisik || '').trim()
  const fokusPerbaikan = String(body.fokusPerbaikan || '').trim()

  if (!nama || !kegiatan || !targetLuaran || !pj || !buktiFisik || !fokusPerbaikan) {
    throw createError({ statusCode: 400, statusMessage: 'Field wajib belum lengkap' })
  }

  const bulanAktifRaw = Array.isArray(body.bulanAktif) ? body.bulanAktif.map(String) : []
  const bulanAktif = MONTHS.filter((m) => bulanAktifRaw.includes(m))
  const realisasiGanjil = Math.max(0, Math.min(100, Number(body.realisasiGanjil) || 0))
  const targetGenap = Math.max(1, Math.min(100, Number(body.targetGenap) || 100))
  const realisasiGenap = Math.max(0, Math.min(100, Number(body.realisasiGenap) || 0))

  let status = 'Direncanakan'
  if (realisasiGenap >= targetGenap) status = 'Selesai'
  else if (realisasiGenap > 0) status = 'Dalam Proses'

  const maxUrutan = await prisma.programKerja.aggregate({
    where: { tahunAjaranId: year.id },
    _max: { urutan: true },
  })
  const urutan = (maxUrutan._max.urutan ?? 0) + 1
  const shortLabel = `${urutan}. ${nama.slice(0, 18)}${nama.length > 18 ? '…' : ''}`

  const created = await prisma.programKerja.create({
    data: {
      tahunAjaranId: year.id,
      urutan,
      nama,
      shortLabel,
      kegiatan,
      targetLuaran,
      waktu: formatMonthsLabel(bulanAktif, year.tahunAjaran),
      bulanAktif,
      pj,
      realisasiGanjil,
      targetGenap,
      realisasiGenap,
      status,
      buktiFisik,
      linkBukti: '',
      catatanEvaluasi: '',
      fokusPerbaikan,
      statusTindakLanjut: 'Belum Ditindaklanjuti',
      isDefault: false,
    },
  })

  return created
})
