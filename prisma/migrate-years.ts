import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const existing = await prisma.tahunAjaran.findFirst({ orderBy: { id: 'asc' } })

  const tahunAjaran =
    existing ??
    (await prisma.tahunAjaran.create({
      data: {
        tahunAjaran: '2026/2027',
        label: 'Semester Genap TA 2026/2027 (Periode Januari – Juni 2027)',
        isActive: true,
      },
    }))

  await prisma.tahunAjaran.updateMany({ data: { isActive: false } })
  await prisma.tahunAjaran.update({ where: { id: tahunAjaran.id }, data: { isActive: true } })

  const programs = await prisma.programKerja.updateMany({
    where: { tahunAjaranId: null },
    data: { tahunAjaranId: tahunAjaran.id },
  })

  const verifications = await prisma.reportVerification.updateMany({
    where: { tahunAjaranId: null },
    data: { tahunAjaranId: tahunAjaran.id },
  })

  const settings = await prisma.schoolSetting.updateMany({
    where: { tahunAjaranId: null },
    data: { tahunAjaranId: tahunAjaran.id },
  })

  console.log(`Migrasi selesai: ${programs.count} program, ${verifications.count} verifikasi, ${settings.count} pengaturan -> ${tahunAjaran.tahunAjaran}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
