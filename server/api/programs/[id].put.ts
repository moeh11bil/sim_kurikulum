import { prisma } from '../../utils/prisma'
import { ensureDataEditable } from '../../utils/verificationGuard'
import { resolveYear } from '../../utils/years'
import { formatMonthsLabel, MONTHS } from '../../utils/programDefaults'
import { requireRole } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  await requireRole(event, ['KURIKULUM'])
  await ensureDataEditable(event)
  const year = await resolveYear(event, { requireActive: true })
  const id = Number(getRouterParam(event, 'id'))
  if (!id || Number.isNaN(id)) {
    throw createError({ statusCode: 400, statusMessage: 'ID tidak valid' })
  }

  const existing = await prisma.programKerja.findFirst({
    where: { id, tahunAjaranId: year.id },
  })
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'Program tidak ditemukan pada tahun ajaran ini' })
  }

  const body = await readBody(event)
  const data: Record<string, unknown> = {}

  if (body.realisasiGenap !== undefined) {
    data.realisasiGenap = Math.max(0, Math.min(100, Number(body.realisasiGenap) || 0))
  }
  if (body.realisasiGanjil !== undefined) {
    data.realisasiGanjil = Math.max(0, Math.min(100, Number(body.realisasiGanjil) || 0))
  }
  if (body.targetGenap !== undefined) {
    data.targetGenap = Math.max(1, Math.min(100, Number(body.targetGenap) || 100))
  }
  if (body.status !== undefined) data.status = String(body.status)
  if (body.buktiFisik !== undefined) data.buktiFisik = String(body.buktiFisik).trim()
  if (body.linkBukti !== undefined) data.linkBukti = String(body.linkBukti).trim()
  if (body.catatanEvaluasi !== undefined) data.catatanEvaluasi = String(body.catatanEvaluasi).trim()
  if (body.fokusPerbaikan !== undefined) data.fokusPerbaikan = String(body.fokusPerbaikan).trim()
  if (body.statusTindakLanjut !== undefined) data.statusTindakLanjut = String(body.statusTindakLanjut)
  if (body.nama !== undefined) data.nama = String(body.nama).trim()
  if (body.kegiatan !== undefined) data.kegiatan = String(body.kegiatan).trim()
  if (body.targetLuaran !== undefined) data.targetLuaran = String(body.targetLuaran).trim()
  if (body.pj !== undefined) data.pj = String(body.pj).trim()

  if (body.bulanAktif !== undefined) {
    const bulanAktifRaw = Array.isArray(body.bulanAktif) ? body.bulanAktif.map(String) : []
    const bulanAktif = MONTHS.filter((m) => bulanAktifRaw.includes(m))
    data.bulanAktif = bulanAktif
    data.waktu = formatMonthsLabel(bulanAktif, year.tahunAjaran)
  }

  const updated = await prisma.programKerja.update({
    where: { id },
    data,
  })

  return updated
})
