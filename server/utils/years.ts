import type { H3Event } from 'h3'
import { prisma } from './prisma'
import type { TahunAjaran } from '@prisma/client'

export async function getActiveYear(): Promise<TahunAjaran | null> {
  return prisma.tahunAjaran.findFirst({
    where: { isActive: true },
    orderBy: { id: 'desc' },
  })
}

export async function resolveYear(event: H3Event, options: { requireActive?: boolean } = {}): Promise<TahunAjaran> {
  const raw = getQuery(event).yearId
  const value = Array.isArray(raw) ? raw[0] : raw

  let year: TahunAjaran | null = null
  if (value !== undefined && value !== '') {
    const id = Number(value)
    if (!Number.isInteger(id) || id <= 0) {
      throw createError({ statusCode: 400, statusMessage: 'Tahun ajaran tidak valid' })
    }
    year = await prisma.tahunAjaran.findUnique({ where: { id } })
    if (!year) {
      throw createError({ statusCode: 404, statusMessage: 'Tahun ajaran tidak ditemukan' })
    }
  } else {
    year = await getActiveYear()
    if (!year) {
      throw createError({ statusCode: 404, statusMessage: 'Belum ada tahun ajaran aktif' })
    }
  }

  if (options.requireActive && !year.isActive) {
    throw createError({
      statusCode: 409,
      statusMessage: `TA ${year.tahunAjaran} adalah arsip. Data arsip hanya bisa dilihat, dicetak, dan diekspor.`,
    })
  }

  return year
}
