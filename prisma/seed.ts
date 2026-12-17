import { PrismaClient } from '@prisma/client'
import { randomBytes, scryptSync } from 'node:crypto'
import { buildDefaultPrograms, buildPeriodeLabel } from '../server/utils/programDefaults'

const prisma = new PrismaClient()

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

async function main() {
  const tahunAjaran = '2026/2027'

  let year = await prisma.tahunAjaran.findFirst({ where: { tahunAjaran } })
  if (!year) {
    year = await prisma.tahunAjaran.create({
      data: { tahunAjaran, label: buildPeriodeLabel(tahunAjaran), isActive: true },
    })
    console.log(`Tahun ajaran dibuat: ${tahunAjaran}`)
  } else {
    await prisma.tahunAjaran.updateMany({ data: { isActive: false } })
    year = await prisma.tahunAjaran.update({ where: { id: year.id }, data: { isActive: true } })
    console.log(`Tahun ajaran sudah ada: ${tahunAjaran}`)
  }

  const programCount = await prisma.programKerja.count({ where: { tahunAjaranId: year.id } })
  if (programCount === 0) {
    await prisma.programKerja.createMany({
      data: buildDefaultPrograms(tahunAjaran).map((p) => ({ ...p, tahunAjaranId: year.id })),
    })
    console.log('Seed program kerja: 7 data ditambahkan.')
  } else {
    console.log(`Seed program kerja dilewati: sudah ada ${programCount} data.`)
  }

  const ver = await prisma.reportVerification.findUnique({ where: { tahunAjaranId: year.id } })
  if (!ver) {
    await prisma.reportVerification.create({
      data: { tahunAjaranId: year.id, status: 'DRAFT', isVerified: false, requestedBy: '', verifiedBy: '', note: '' },
    })
    console.log('Seed verifikasi laporan dibuat.')
  }

  const setting = await prisma.schoolSetting.findUnique({ where: { tahunAjaranId: year.id } })
  if (!setting) {
    await prisma.schoolSetting.create({
      data: { tahunAjaranId: year.id, periode: buildPeriodeLabel(tahunAjaran) },
    })
    console.log('Seed pengaturan madrasah dibuat.')
  }

  const userCount = await prisma.user.count()
  if (userCount === 0) {
    await prisma.user.createMany({
      data: [
        { username: 'admin', password: hashPassword('admin123'), name: 'Administrator', role: 'ADMIN', active: true },
        { username: 'kurikulum', password: hashPassword('kurikulum123'), name: 'Wakasek Kurikulum', role: 'KURIKULUM', active: true },
        { username: 'kepsek', password: hashPassword('kepsek123'), name: 'Kepala Madrasah', role: 'KEPALA_MADRASAH', active: true },
      ],
    })
    console.log('Seed user: admin, kurikulum, kepsek ditambahkan.')
  } else {
    console.log(`Seed user dilewati: sudah ada ${userCount} user.`)
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
