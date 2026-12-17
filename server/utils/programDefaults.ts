export const MONTHS_GENAP = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun'] as const
export const MONTHS_GANJIL = ['Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'] as const
export const MONTHS = [...MONTHS_GANJIL, ...MONTHS_GENAP] as const

const MONTH_ID: Record<string, string> = {
  Jul: 'Juli',
  Agu: 'Agustus',
  Sep: 'September',
  Okt: 'Oktober',
  Nov: 'November',
  Des: 'Desember',
  Jan: 'Januari',
  Feb: 'Februari',
  Mar: 'Maret',
  Apr: 'April',
  Mei: 'Mei',
  Jun: 'Juni',
}

export function parseTahunAjaran(tahunAjaran: string) {
  const match = /^(\d{4})\/(\d{4})$/.exec(String(tahunAjaran || '').trim())
  if (!match) return { start: 2026, end: 2027 }
  return { start: Number(match[1]), end: Number(match[2]) }
}

export function buildMonthFull(tahunAjaran: string): Record<string, string> {
  const { start, end } = parseTahunAjaran(tahunAjaran)
  const result: Record<string, string> = {}
  MONTHS.forEach((m) => {
    result[m] = `${MONTH_ID[m]} ${MONTHS_GANJIL.includes(m as any) ? start : end}`
  })
  return result
}

export function yearOfMonth(month: string, tahunAjaran: string): number {
  const { start, end } = parseTahunAjaran(tahunAjaran)
  return MONTHS_GANJIL.includes(month as any) ? start : end
}

export function formatMonthsLabel(bulanAktif: string[], tahunAjaran = '2026/2027'): string {
  if (!bulanAktif || bulanAktif.length === 0) return 'Belum dijadwalkan'
  const ordered = MONTHS.filter((m) => bulanAktif.includes(m))
  if (ordered.length === 0) return 'Belum dijadwalkan'

  const { start, end } = parseTahunAjaran(tahunAjaran)
  const yearOf = (m: string) => (MONTHS_GANJIL.includes(m as any) ? start : end)

  if (ordered.length === 1) return `${MONTH_ID[ordered[0]]} ${yearOf(ordered[0])}`

  const idxList = ordered.map((m) => MONTHS.indexOf(m))
  const isContiguous = idxList.every((val, i) => i === 0 || val === idxList[i - 1] + 1)
  if (isContiguous) {
    const first = ordered[0]
    const last = ordered[ordered.length - 1]
    if (yearOf(first) !== yearOf(last)) {
      return `${MONTH_ID[first]} ${yearOf(first)} – ${MONTH_ID[last]} ${yearOf(last)}`
    }
    return `${MONTH_ID[first]} – ${MONTH_ID[last]} ${yearOf(last)}`
  }

  if (ordered.length === 2) {
    return ordered.map((m) => `${MONTH_ID[m]} ${yearOf(m)}`).join(' & ')
  }

  const names = ordered.map((m) => `${MONTH_ID[m]} ${yearOf(m)}`)
  return `${names.slice(0, -1).join(', ')}, dan ${names[names.length - 1]}`
}

export function buildPeriodeLabel(tahunAjaran: string): string {
  const { end } = parseTahunAjaran(tahunAjaran)
  return `Semester Genap TA ${tahunAjaran} (Periode Januari – Juni ${end})`
}

export function buildDefaultPrograms(tahunAjaran: string) {
  const { end } = parseTahunAjaran(tahunAjaran)
  return defaultPrograms.map((program) => ({
    ...program,
    waktu: program.waktu.replace(/2027/g, String(end)),
  }))
}

export const defaultPrograms = [
  {
    urutan: 1,
    nama: 'Perencanaan dan Penyelarasan Kurikulum',
    shortLabel: '1. Penyelarasan Kurikulum',
    kegiatan:
      'Evaluasi ketercapaian KSP semester ganjil, penyesuaian kalender akademik semester genap (mengunci jadwal supervisi dan MGMP agar tidak tergeser agenda insidental), serta analisis minggu efektif belajar kelas X, XI, dan XII.',
    targetLuaran:
      'Dokumen kalender akademik semester genap yang terkunci dan analisis minggu efektif terdistribusi.',
    waktu: 'Januari 2027',
    bulanAktif: ['Jan'],
    pj: 'Kepala Sekolah dan Wakasek Kurikulum',
    realisasiGanjil: 100,
    targetGenap: 100,
    realisasiGenap: 0,
    status: 'Direncanakan',
    buktiFisik: 'Dokumen KSP Revisi & Kalender Akademik',
    linkBukti: '',
    catatanEvaluasi: '',
    fokusPerbaikan: 'Mengunci jadwal supervisi & MGMP dalam kalender bulanan.',
    statusTindakLanjut: 'Belum Ditindaklanjuti',
    isDefault: true,
  },
  {
    urutan: 2,
    nama: 'Penataan dan Pemutakhiran Beban Kerja Guru',
    shortLabel: '2. Beban Kerja Guru',
    kegiatan:
      'Reviu SK pembagian tugas mengajar semester genap, penyesuaian ekuivalensi tugas tambahan sesuai Permendikdasmen Nomor 11 Tahun 2025, serta pembaruan jadwal KBM dan sinkronisasi data dengan operator.',
    targetLuaran:
      'SK pembagian tugas semester genap terbit dan jadwal KBM berlaku sejak hari pertama efektif belajar.',
    waktu: 'Januari 2027',
    bulanAktif: ['Jan'],
    pj: 'Wakasek Kurikulum, Staf Tata Usaha Akademik, dan Operator Sekolah',
    realisasiGanjil: 100,
    targetGenap: 100,
    realisasiGenap: 0,
    status: 'Direncanakan',
    buktiFisik: 'SK Pembagian Tugas & Jadwal KBM',
    linkBukti: '',
    catatanEvaluasi: '',
    fokusPerbaikan: 'Pemutakhiran SK & sinkronisasi data operator sejak pekan ke-1.',
    statusTindakLanjut: 'Belum Ditindaklanjuti',
    isDefault: true,
  },
  {
    urutan: 3,
    nama: 'Pengelolaan dan Validasi Perangkat Pembelajaran',
    shortLabel: '3. Perangkat Pembelajaran',
    kegiatan:
      'Pendampingan penyusunan modul ajar, alur tujuan pembelajaran, serta lokakarya penyusunan instrumen asesmen autentik untuk semester genap.',
    targetLuaran:
      'Seluruh guru memiliki perangkat ajar dan instrumen asesmen autentik yang tervalidasi sebelum KBM efektif.',
    waktu: 'Januari – Februari 2027',
    bulanAktif: ['Jan', 'Feb'],
    pj: 'Wakasek Kurikulum dan Koordinator Rumpun Mata Pelajaran',
    realisasiGanjil: 100,
    targetGenap: 100,
    realisasiGenap: 0,
    status: 'Direncanakan',
    buktiFisik: 'Rekap Validasi Perangkat Ajar',
    linkBukti: '',
    catatanEvaluasi: '',
    fokusPerbaikan: 'Penguatan instrumen asesmen autentik & rubrik penilaian.',
    statusTindakLanjut: 'Belum Ditindaklanjuti',
    isDefault: true,
  },
  {
    urutan: 4,
    nama: 'Pelaksanaan Pembelajaran Intrakurikuler dan Supervisi Akademik',
    shortLabel: '4. KBM & Supervisi',
    kegiatan:
      'Pemantauan keterlaksanaan KBM harian sesuai jadwal baku, pelaksanaan supervisi akademik kelas (pra-observasi, observasi, dan umpan balik), serta tindak lanjut hasil supervisi.',
    targetLuaran:
      'Seluruh guru tersupervisi sesuai jadwal tetap bulanan dan memperoleh catatan umpan balik tertulis.',
    waktu: 'Januari – April 2027',
    bulanAktif: ['Jan', 'Feb', 'Mar', 'Apr'],
    pj: 'Kepala Sekolah dan Wakasek Kurikulum',
    realisasiGanjil: 92,
    targetGenap: 100,
    realisasiGenap: 0,
    status: 'Direncanakan',
    buktiFisik: 'Instrumen & Laporan Supervisi Kelas',
    linkBukti: '',
    catatanEvaluasi: '',
    fokusPerbaikan: 'Jadwal supervisi tetap agar tidak tergeser agenda insidental.',
    statusTindakLanjut: 'Belum Ditindaklanjuti',
    isDefault: true,
  },
  {
    urutan: 5,
    nama: 'Penguatan Kokurikuler Pembelajaran Berbasis Projek',
    shortLabel: '5. Kokurikuler Projek',
    kegiatan:
      'Sinkronisasi modul projek lintas mata pelajaran sejak pekan pertama, pendampingan kelompok belajar siswa, dan penyelenggaraan gelar karya semester genap.',
    targetLuaran:
      'Terlaksananya 1 tema projek semester genap pada seluruh rombongan belajar kelas X–XII secara tepat waktu.',
    waktu: 'Januari – Mei 2027',
    bulanAktif: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei'],
    pj: 'Wakasek Kurikulum dan Koordinator Pembelajaran Berbasis Projek',
    realisasiGanjil: 85,
    targetGenap: 100,
    realisasiGenap: 0,
    status: 'Direncanakan',
    buktiFisik: 'Modul Projek & Dokumentasi Gelar Karya',
    linkBukti: '',
    catatanEvaluasi: '',
    fokusPerbaikan: 'Sinkronisasi modul & jadwal kolaborasi guru lintas mapel.',
    statusTindakLanjut: 'Belum Ditindaklanjuti',
    isDefault: true,
  },
  {
    urutan: 6,
    nama: 'Penyelenggaraan Asesmen, Evaluasi Ketuntasan, dan Pelaporan',
    shortLabel: '6. Asesmen & Pelaporan',
    kegiatan:
      'Rapat koordinasi triwulanan pemantauan ketuntasan belajar bersama Wali Kelas dan Guru BK, penyelenggaraan ASTS, ASAS, Asesmen Akhir Jenjang Kelas XII, serta pengolahan rapor kenaikan kelas dan kelulusan.',
    targetLuaran:
      'Seluruh peserta didik mengikuti asesmen sesuai jadwal, ketuntasan belajar terkawal, dan rapor terbit tepat waktu.',
    waktu: 'Maret, Mei, dan Juni 2027',
    bulanAktif: ['Mar', 'Mei', 'Jun'],
    pj: 'Wakasek Kurikulum, Wali Kelas, Guru BK, dan Staf Tata Usaha Akademik',
    realisasiGanjil: 96,
    targetGenap: 100,
    realisasiGenap: 0,
    status: 'Direncanakan',
    buktiFisik: 'Berita Acara Ujian, Notulen Pleno & Rapor',
    linkBukti: '',
    catatanEvaluasi: '',
    fokusPerbaikan: 'Rapat triwulanan ketuntasan belajar bersama Wali Kelas & BK.',
    statusTindakLanjut: 'Belum Ditindaklanjuti',
    isDefault: true,
  },
  {
    urutan: 7,
    nama: 'Peningkatan Kompetensi Guru dan Digitalisasi Administrasi',
    shortLabel: '7. Kompetensi & Digital',
    kegiatan:
      'Pelaksanaan jadwal tetap pertemuan MGMP internal bulanan, lokakarya pemanfaatan platform digital pembelajaran, serta diseminasi praktik baik antarguru.',
    targetLuaran:
      'Terlaksananya minimal 4 kali pertemuan MGMP internal terjadwal dan peningkatan pemanfaatan media ajar digital.',
    waktu: 'Januari – Mei 2027',
    bulanAktif: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei'],
    pj: 'Wakasek Kurikulum dan Koordinator Pengelolaan Kinerja & Kompetensi',
    realisasiGanjil: 88,
    targetGenap: 100,
    realisasiGenap: 0,
    status: 'Direncanakan',
    buktiFisik: 'Daftar Hadir & Notulen MGMP Internal',
    linkBukti: '',
    catatanEvaluasi: '',
    fokusPerbaikan: 'Lokakarya media digital & diseminasi praktik baik terjadwal.',
    statusTindakLanjut: 'Belum Ditindaklanjuti',
    isDefault: true,
  },
]
