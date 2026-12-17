<script setup lang="ts">
import { Chart, registerables } from 'chart.js'

Chart.register(...registerables)

type Program = {
  id: number
  urutan: number
  nama: string
  shortLabel: string
  kegiatan: string
  targetLuaran: string
  waktu: string
  bulanAktif: string[]
  pj: string
  realisasiGanjil: number
  targetGenap: number
  realisasiGenap: number
  status: string
  buktiFisik: string
  linkBukti: string
  catatanEvaluasi: string
  fokusPerbaikan: string
  statusTindakLanjut: string
  isDefault: boolean
}

type VerificationStatus = 'DRAFT' | 'SUBMITTED' | 'VERIFIED'
type TahunAjaran = {
  id: number
  tahunAjaran: string
  label: string
  isActive: boolean
  programCount?: number
  verificationStatus?: VerificationStatus
  updatedAt?: string
}

const MONTHS_GENAP = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun'] as const
const MONTHS_GANJIL = ['Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'] as const
const MONTHS = [...MONTHS_GANJIL, ...MONTHS_GENAP] as const
const MONTH_ID: Record<string, string> = {
  Jul: 'Juli', Agu: 'Agustus', Sep: 'September', Okt: 'Oktober', Nov: 'November', Des: 'Desember',
  Jan: 'Januari', Feb: 'Februari', Mar: 'Maret', Apr: 'April', Mei: 'Mei', Jun: 'Juni',
}

const years = ref<TahunAjaran[]>([])
const selectedYearId = ref<number | null>(null)
const yearLoading = ref(false)
const newYearInput = ref('')

const selectedYear = computed(() => years.value.find((y) => y.id === selectedYearId.value) || null)
const activeYear = computed(() => years.value.find((y) => y.isActive) || null)
const isActiveYear = computed(() => Boolean(selectedYear.value?.isActive))
const yearStart = computed(() => Number(String(selectedYear.value?.tahunAjaran || '2026/2027').split('/')[0] || 2026))
const yearEnd = computed(() => Number(String(selectedYear.value?.tahunAjaran || '2026/2027').split('/')[1] || 2027))
const MONTH_FULL = computed<Record<string, string>>(() => {
  const out: Record<string, string> = {}
  MONTHS.forEach((m) => {
    out[m] = `${MONTH_ID[m]} ${MONTHS_GANJIL.includes(m as any) ? yearStart.value : yearEnd.value}`
  })
  return out
})

const INSTITUTION = ref({
  namaMadrasah: 'MA Al Ikhlas Kabupaten Karawang',
  periode: 'Semester Genap TA 2026/2027 (Periode Januari – Juni 2027)',
  regulasi: 'Permendikdasmen Nomor 11 Tahun 2025 tentang Pemenuhan Beban Kerja Guru',
  kepalaMadrasah: 'Deden Rahmat Yusuf, S.Pd.I.',
  nipKepalaMadrasah: '',
  wakasekKurikulum: 'Saanan, M.Pd.',
  nipWakasekKurikulum: '',
})
const settingsForm = ref({ ...INSTITUTION.value })
const savingSettings = ref(false)

const auth = useAuthUser()
const isAdmin = computed(() => auth.value?.role === 'ADMIN')
const isKepsek = computed(() => auth.value?.role === 'KEPALA_MADRASAH')
const canEdit = computed(() => auth.value?.role === 'KURIKULUM' && isActiveYear.value)
const canManageData = computed(() => canEdit.value && verification.value.status === 'DRAFT')
const canActOnVerification = computed(() => isKepsek.value && isActiveYear.value)

const apiQuery = () => (selectedYearId.value ? { yearId: selectedYearId.value } : {})

function roleLabel(role?: string) {
  if (role === 'ADMIN') return 'Admin'
  if (role === 'KURIKULUM') return 'Waka Kurikulum'
  if (role === 'KEPALA_MADRASAH') return 'Kepala Madrasah'
  return role || '-'
}

const programs = ref<Program[]>([])
const loading = ref(true)
const loadError = ref('')

// verification
type Verification = { status: VerificationStatus; isVerified: boolean; requestedBy: string; requestedAt: string | null; verifiedBy: string; verifiedAt: string | null; note: string }
const verification = ref<Verification>({ status: 'DRAFT', isVerified: false, requestedBy: '', requestedAt: null, verifiedBy: '', verifiedAt: null, note: '' })
const verifyNote = ref('')
const verifySaving = ref(false)
const verificationReadyCount = computed(() => programs.value.filter((p) => p.status === 'Selesai').length)
const verificationEvidenceCount = computed(() => programs.value.filter((p) => Boolean(String(p.buktiFisik || '').trim())).length)
const dataEditable = computed(() => verification.value.status === 'DRAFT' && isActiveYear.value)

// admin user management
const users = ref<Array<{ id:number; username:string; name:string; role:string; active:boolean }>>([])
const userForm = ref({ id: null as number | null, username: '', name: '', password: '', role: 'KURIKULUM', active: true })
const userFormMode = ref<'create'|'edit'>('create')
const userSaving = ref(false)

const currentTab = ref<'dashboard' | 'matriks' | 'jadwal' | 'evaluasi' | 'admin'>('dashboard')
const activeStatusFilter = ref<'Semua' | 'Direncanakan' | 'Dalam Proses' | 'Selesai'>('Semua')
const filterMonth = ref('Semua')
const searchKeyword = ref('')
const isPreviewOpen = ref(false)
const scheduleSemester = ref<'Genap' | 'Ganjil'>('Genap')
const scheduleMonths = computed(() => scheduleSemester.value === 'Genap' ? [...MONTHS_GENAP] : [...MONTHS_GANJIL])

const toastMessage = ref('')
const toastVisible = ref(false)
let toastTimer: ReturnType<typeof setTimeout> | null = null

// modals
const showUpdateModal = ref(false)
const showAddModal = ref(false)
const showEditModal = ref(false)
const showConfirmModal = ref(false)
const confirmTitle = ref('')
const confirmMessage = ref('')
const confirmActionLabel = ref('Ya, Lanjutkan')
const confirmAction = ref<null | (() => Promise<void> | void)>(null)

// edit program (detail) form
const editDetailId = ref<number | null>(null)
const editNama = ref('')
const editPj = ref('')
const editKegiatan = ref('')
const editLuaran = ref('')
const editBukti = ref('')
const editFokus = ref('')
const editGanjil = ref(0)
const editTarget = ref(100)

// update form
const editId = ref<number | null>(null)
const editProgram = ref<Program | null>(null)
const editRealisasi = ref(0)
const editStatus = ref('Direncanakan')
const editBuktiFisik = ref('')
const editLinkBukti = ref('')
const editCatatan = ref('')

// add form
const addNama = ref('')
const addPj = ref('')
const addKegiatan = ref('')
const addLuaran = ref('')
const addBukti = ref('')
const addFokus = ref('')
const addGanjil = ref(0)
const addTarget = ref(100)
const addGenap = ref(0)
const addMonths = ref<string[]>([])

const chartComparisonEl = ref<HTMLCanvasElement | null>(null)
const chartWorkloadEl = ref<HTMLCanvasElement | null>(null)
let chartComparison: Chart | null = null
let chartWorkload: Chart | null = null

function showToast(message: string) {
  toastMessage.value = message
  toastVisible.value = true
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastVisible.value = false
  }, 2800)
}

async function fetchYears() {
  const data = await $fetch<{ years: TahunAjaran[] }>('/api/years')
  years.value = data.years || []
  if (!selectedYearId.value) {
    const active = years.value.find((y) => y.isActive)
    selectedYearId.value = active?.id || years.value[0]?.id || null
  } else if (!years.value.some((y) => y.id === selectedYearId.value)) {
    const active = years.value.find((y) => y.isActive)
    selectedYearId.value = active?.id || years.value[0]?.id || null
  }
}

async function fetchPrograms() {
  loading.value = true
  loadError.value = ''
  try {
    const data = await $fetch<Program[]>('/api/programs', { query: apiQuery() })
    programs.value = data.map((p) => ({
      ...p,
      bulanAktif: Array.isArray(p.bulanAktif) ? (p.bulanAktif as string[]) : [],
    }))
  } catch (err: any) {
    loadError.value = err?.data?.statusMessage || err?.message || 'Gagal memuat data dari server.'
  } finally {
    loading.value = false
  }
}

async function fetchVerification() {
  try {
    const v = await $fetch<any>('/api/verification', { query: apiQuery() })
    verification.value = v
    verifyNote.value = v.note || ''
  } catch {}
}

async function fetchSettings() {
  try {
    const s = await $fetch<any>('/api/settings', { query: apiQuery() })
    INSTITUTION.value = { ...INSTITUTION.value, ...s }
    settingsForm.value = { ...INSTITUTION.value }
  } catch {}
}

async function saveSettings() {
  savingSettings.value = true
  try {
    const s = await $fetch<any>('/api/settings', { method: 'PUT', query: apiQuery(), body: settingsForm.value })
    INSTITUTION.value = { ...INSTITUTION.value, ...s }
    settingsForm.value = { ...INSTITUTION.value }
    showToast('Pengaturan madrasah berhasil disimpan')
  } catch (err: any) {
    showToast(err?.data?.statusMessage || 'Gagal menyimpan pengaturan')
  } finally {
    savingSettings.value = false
  }
}

const verificationActionMessages: Record<string, string> = {
  REQUEST: 'Laporan diajukan untuk verifikasi',
  WITHDRAW: 'Pengajuan verifikasi dibatalkan',
  VERIFY: 'Laporan berhasil diverifikasi',
  RETURN: 'Laporan dikembalikan untuk perbaikan',
  UNVERIFY: 'Verifikasi dibatalkan',
}

async function saveVerification(action: string) {
  verifySaving.value = true
  try {
    const v = await $fetch<any>('/api/verification', { method: 'PUT', query: apiQuery(), body: { action, note: verifyNote.value } })
    verification.value = v
    verifyNote.value = v.note || ''
    showToast(verificationActionMessages[action] || 'Status verifikasi diperbarui')
    await fetchPrograms()
  } catch (err: any) {
    showToast(err?.data?.statusMessage || 'Gagal menyimpan verifikasi')
  } finally {
    verifySaving.value = false
  }
}

async function switchYear(id: number) {
  if (id === selectedYearId.value) return
  selectedYearId.value = id
  await Promise.all([fetchPrograms(), fetchVerification(), fetchSettings()])
}

async function createNewYear() {
  const value = newYearInput.value.trim()
  const match = /^(\d{4})\/(\d{4})$/.exec(value)
  if (!match || Number(match[2]) !== Number(match[1]) + 1) {
    showToast('Format tahun ajaran harus seperti 2027/2028')
    return
  }
  confirmTitle.value = 'Buat Tahun Ajaran Baru'
  confirmMessage.value = `TA ${value} akan dibuat, langsung menjadi tahun aktif, dan data kerja baru dimulai dari template awal. Tahun ${selectedYear.value?.tahunAjaran || 'sebelumnya'} tetap tersimpan sebagai arsip. Lanjutkan?`
  confirmActionLabel.value = 'Buat & Aktifkan'
  confirmAction.value = async () => {
    try {
      const created = await $fetch<TahunAjaran>('/api/years', { method: 'POST', body: { tahunAjaran: value } })
      await fetchYears()
      selectedYearId.value = created.id
      newYearInput.value = ''
      await Promise.all([fetchPrograms(), fetchVerification(), fetchSettings()])
      showToast(`TA ${created.tahunAjaran} dibuat dan aktif`)
    } catch (err: any) {
      showToast(err?.data?.statusMessage || 'Gagal membuat tahun ajaran')
    }
  }
  showConfirmModal.value = true
}

async function activateYear(year: TahunAjaran) {
  confirmTitle.value = 'Aktifkan Tahun Ajaran'
  confirmMessage.value = `TA ${year.tahunAjaran} akan dijadikan tahun aktif. Tahun aktif sebelumnya akan menjadi arsip. Lanjutkan?`
  confirmActionLabel.value = 'Aktifkan'
  confirmAction.value = async () => {
    try {
      await $fetch(`/api/years/${year.id}/activate`, { method: 'PUT' })
      await fetchYears()
      selectedYearId.value = year.id
      await Promise.all([fetchPrograms(), fetchVerification(), fetchSettings()])
      showToast(`TA ${year.tahunAjaran} sekarang aktif`)
    } catch (err: any) {
      showToast(err?.data?.statusMessage || 'Gagal mengaktifkan tahun ajaran')
    }
  }
  showConfirmModal.value = true
}

async function fetchUsers() {
  try {
    users.value = await $fetch<any[]>('/api/users')
  } catch (err: any) {
    showToast(err?.data?.statusMessage || 'Gagal memuat user')
  }
}

function resetUserForm() {
  userForm.value = { id: null, username: '', name: '', password: '', role: 'KURIKULUM', active: true }
  userFormMode.value = 'create'
}

function editUser(u: any) {
  userForm.value = { id: u.id, username: u.username, name: u.name, password: '', role: u.role, active: u.active }
  userFormMode.value = 'edit'
}

async function saveUser() {
  userSaving.value = true
  try {
    if (userFormMode.value === 'create') {
      await $fetch('/api/users', { method: 'POST', body: userForm.value })
      showToast('User berhasil ditambahkan')
    } else {
      const body: any = { username: userForm.value.username, name: userForm.value.name, role: userForm.value.role, active: userForm.value.active }
      if (userForm.value.password) body.password = userForm.value.password
      await $fetch(`/api/users/${userForm.value.id}`, { method: 'PUT', body })
      showToast('User berhasil diperbarui')
    }
    resetUserForm()
    await fetchUsers()
  } catch (err: any) {
    showToast(err?.data?.statusMessage || 'Gagal menyimpan user')
  } finally {
    userSaving.value = false
  }
}

function confirmDeleteUser(u: any) {
  confirmTitle.value = 'Hapus akun'
  confirmMessage.value = `Akun "${u.username}" (${u.name}) akan dihapus. Tindakan ini tidak dapat dibatalkan.`
  confirmActionLabel.value = 'Hapus akun'
  confirmAction.value = async () => {
    try {
      await $fetch(`/api/users/${u.id}`, { method: 'DELETE' })
      showToast('Akun dihapus')
      await fetchUsers()
    } catch (err: any) {
      showToast(err?.data?.statusMessage || 'Gagal menghapus akun')
    }
  }
  showConfirmModal.value = true
}

async function doLogout() {
  await logout()
}

function formatMonthsLabel(bulanAktif: string[]) {
  if (!bulanAktif || bulanAktif.length === 0) return 'Belum dijadwalkan'
  const ordered = MONTHS.filter((m) => bulanAktif.includes(m))
  if (ordered.length === 0) return 'Belum dijadwalkan'
  const mf = MONTH_FULL.value
  if (ordered.length === 1) return mf[ordered[0]]
  const idxList = ordered.map((m) => MONTHS.indexOf(m))
  const isContiguous = idxList.every((val, i) => i === 0 || val === idxList[i - 1] + 1)
  if (isContiguous) {
    const first = ordered[0]
    const last = ordered[ordered.length - 1]
    const sameYear = (MONTHS_GANJIL.includes(first as any) ? yearStart.value : yearEnd.value) === (MONTHS_GANJIL.includes(last as any) ? yearStart.value : yearEnd.value)
    if (!sameYear) return `${mf[first]} – ${mf[last]}`
    return `${MONTH_ID[first]} – ${mf[last]}`
  }
  if (ordered.length === 2) return `${mf[ordered[0]]} & ${mf[ordered[1]]}`
  const names = ordered.map((m) => mf[m])
  return `${names.slice(0, -1).join(', ')}, dan ${names[names.length - 1]}`
}

function getStatusBadge(status: string) {
  if (status === 'Selesai') return { bg: 'bg-light-secondary-container text-light-primary border-light-primary/20', icon: 'check' }
  if (status === 'Dalam Proses') return { bg: 'bg-warning-container text-on-warning-container border-warning/20', icon: 'clock' }
  return { bg: 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant/60', icon: 'calendar' }
}

const stats = computed(() => {
  const total = programs.value.length
  const avgGanjil = total ? programs.value.reduce((s, p) => s + Number(p.realisasiGanjil || 0), 0) / total : 0
  const avgTargetGenap = total ? programs.value.reduce((s, p) => s + Number(p.targetGenap || 0), 0) / total : 100
  const avgGenap = total ? programs.value.reduce((s, p) => s + Number(p.realisasiGenap || 0), 0) / total : 0
  const selesai = programs.value.filter((p) => p.status === 'Selesai').length
  const proses = programs.value.filter((p) => p.status === 'Dalam Proses').length
  const rencana = programs.value.filter((p) => p.status === 'Direncanakan').length
  const deltaVsGanjil = avgGenap - avgGanjil
  const monthlyCounts: Record<string, number> = {}
  MONTHS.forEach((m) => {
    monthlyCounts[m] = programs.value.filter((p) => Array.isArray(p.bulanAktif) && p.bulanAktif.includes(m)).length
  })
  let peakMonth: string = 'Jan'
  let peakCount = -1
  MONTHS.forEach((m) => {
    if (monthlyCounts[m] > peakCount) {
      peakCount = monthlyCounts[m]
      peakMonth = m
    }
  })
  return { total, avgGanjil, avgTargetGenap, avgGenap, selesai, proses, rencana, deltaVsGanjil, monthlyCounts, peakMonth, peakCount }
})

const filteredPrograms = computed(() => {
  const keyword = searchKeyword.value.trim().toLowerCase()
  return programs.value
    .map((p, index) => ({ ...p, nomorUrut: index + 1 }))
    .filter((p) => {
      if (activeStatusFilter.value !== 'Semua' && p.status !== activeStatusFilter.value) return false
      if (filterMonth.value !== 'Semua' && !(p.bulanAktif || []).includes(filterMonth.value)) return false
      if (keyword) {
        const haystack = `${p.nama} ${p.kegiatan} ${p.targetLuaran} ${p.pj} ${p.buktiFisik} ${p.waktu}`.toLowerCase()
        if (!haystack.includes(keyword)) return false
      }
      return true
    })
})

const gapPrograms = computed(() => {
  return programs.value
    .map((p, idx) => ({ ...p, idx: idx + 1, gap: Number(p.realisasiGenap || 0) - Number(p.targetGenap || 100) }))
    .filter((p) => p.gap < 0)
    .sort((a, b) => a.gap - b.gap)
    .slice(0, 4)
})

const lowGanjilPrograms = computed(() => {
  return programs.value
    .map((p, idx) => ({ ...p, idx: idx + 1 }))
    .filter((p) => Number(p.realisasiGanjil) < 90)
})

const recommendation = computed(() => {
  const avg = stats.value.avgGenap
  if (avg === 0) {
    return {
      title: 'Fase Awal Semester (Persiapan Terjadwal)',
      items: [
        'Prioritaskan penyelesaian Program #1 dan #2 pada pekan pertama Januari sebagai fondasi SK pembagian tugas dan kalender akademik.',
        'Kunci jadwal supervisi akademik (#4) dan pertemuan MGMP (#7) lebih awal mengingat Januari memiliki kepadatan tertinggi (6 program aktif).',
        'Lakukan sinkronisasi modul projek lintas mapel (#5) sejak pekan pertama agar capaian tidak kembali tertahan di bawah 90%.',
      ],
    }
  }
  if (avg < 40) {
    return {
      title: 'Fase Pelaksanaan Awal & Validasi Perangkat',
      items: [
        'Pastikan seluruh perangkat ajar dan instrumen asesmen autentik (#3) tervalidasi sebelum memasuki bulan Februari.',
        'Pantau konsistensi pelaksanaan supervisi kelas (#4) dan dokumentasikan catatan umpan balik tertulis untuk setiap guru.',
        'Catat tautan bukti fisik pada Matriks Kinerja agar audit administrasi kurikulum berjalan real-time.',
      ],
    }
  }
  if (avg < 80) {
    return {
      title: 'Fase Akselerasi Pelaksanaan & Pengendalian Mutu',
      items: [
        'Laksanakan rapat triwulanan ketuntasan belajar bersama Wali Kelas dan Guru BK (#6) sebelum pelaksanaan ASTS dan ASAS.',
        'Evaluasi ketercapaian program #5 dan #7 secara khusus karena memiliki histori realisasi ganjil di bawah 90%.',
        'Verifikasi kelengkapan bukti fisik pada program yang berstatus Dalam Proses agar dapat dituntaskan tepat waktu.',
      ],
    }
  }
  if (avg < 100) {
    return {
      title: 'Fase Finalisasi & Verifikasi Kelengkapan Bukti',
      items: [
        'Tuntaskan sisa selisih target pada program yang belum mencapai 100% sebelum akhir Juni.',
        'Perbarui status tindak lanjut di tab Evaluasi & Laporan serta sematkan seluruh tautan bukti fisik.',
        'Siapkan rekapitulasi akhir untuk penandatanganan Kepala Madrasah dan Wakasek Bidang Kurikulum.',
      ],
    }
  }
  return {
    title: 'Target Semester Genap Tercapai Penuh (100%)',
    items: [
      'Seluruh komponen program kerja telah mencapai 100%. Lakukan verifikasi akhir dokumen bukti fisik di Matriks Kinerja.',
      'Ekspor data ke CSV/Excel untuk arsip digital bidang kurikulum madrasah.',
      'Cetak Laporan Resmi sebagai pertanggungjawaban periode aktif.',
    ],
  }
})

function switchTab(tab: typeof currentTab.value) {
  currentTab.value = tab
  if (tab === 'dashboard') {
    nextTick(() => renderCharts())
  }
}

function setStatusFilter(status: typeof activeStatusFilter.value) {
  activeStatusFilter.value = status
}

function resetTableFilters() {
  activeStatusFilter.value = 'Semua'
  filterMonth.value = 'Semua'
  searchKeyword.value = ''
}

function destroyCharts() {
  if (chartComparison) {
    chartComparison.destroy()
    chartComparison = null
  }
  if (chartWorkload) {
    chartWorkload.destroy()
    chartWorkload = null
  }
}

function renderCharts() {
  if (!import.meta.client) return
  if (currentTab.value !== 'dashboard') return
  if (!chartComparisonEl.value || !chartWorkloadEl.value) return

  destroyCharts()

  const labels = programs.value.map((p, idx) => p.shortLabel || `${idx + 1}. ${p.nama.slice(0, 18)}${p.nama.length > 18 ? '…' : ''}`)
  const ganjilData = programs.value.map((p) => Number(p.realisasiGanjil || 0))
  const targetData = programs.value.map((p) => Number(p.targetGenap || 100))
  const genapData = programs.value.map((p) => Number(p.realisasiGenap || 0))

  chartComparison = new Chart(chartComparisonEl.value, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Realisasi Sem. Ganjil (%)', data: ganjilData, backgroundColor: '#94A3B8', borderRadius: 4, barPercentage: 0.78, categoryPercentage: 0.72 },
        { label: 'Target Sem. Genap (%)', data: targetData, backgroundColor: '#A7F3D0', borderColor: '#34D399', borderWidth: 1, borderRadius: 4, barPercentage: 0.78, categoryPercentage: 0.72 },
        { label: 'Realisasi Sem. Genap (%)', data: genapData, backgroundColor: '#047857', borderRadius: 4, barPercentage: 0.78, categoryPercentage: 0.72 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0F172A',
          padding: 10,
          titleFont: { family: 'Plus Jakarta Sans', size: 12, weight: '600' },
          bodyFont: { family: 'JetBrains Mono', size: 11 },
          callbacks: {
            title: (items) => {
              const idx = items[0].dataIndex
              return programs.value[idx] ? `${idx + 1}. ${programs.value[idx].nama}` : ''
            },
            label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.y}%`,
          },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { family: 'Plus Jakarta Sans', size: 11 }, color: '#475569', maxRotation: 20, minRotation: 0 } },
        y: { beginAtZero: true, max: 110, grid: { color: '#F1F5F9' }, ticks: { stepSize: 20, font: { family: 'JetBrains Mono', size: 11 }, color: '#64748B', callback: (val) => (Number(val) <= 100 ? `${val}%` : '') } },
      },
    },
  })

  const monthValues = MONTHS.map((m) => stats.value.monthlyCounts[m] || 0)
  chartWorkload = new Chart(chartWorkloadEl.value, {
    data: {
      labels: MONTHS.map((m) => `${m} ${MONTHS_GANJIL.includes(m as any) ? "'26" : "'27"}`),
      datasets: [
        { type: 'line' as const, label: 'Tren Kepadatan', data: monthValues, borderColor: '#065F46', backgroundColor: '#065F46', borderWidth: 2, pointRadius: 4, pointBackgroundColor: '#FFFFFF', pointBorderColor: '#047857', pointBorderWidth: 2, tension: 0.25, order: 1 },
        { type: 'bar' as const, label: 'Jumlah Program Aktif', data: monthValues, backgroundColor: monthValues.map((v) => (v >= 5 ? '#047857' : v >= 3 ? '#10B981' : '#94A3B8')), borderRadius: 6, barPercentage: 0.55, order: 2 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0F172A',
          padding: 10,
          titleFont: { family: 'Plus Jakarta Sans', size: 12, weight: '600' },
          bodyFont: { family: 'JetBrains Mono', size: 11 },
          callbacks: {
            title: (items) => MONTH_FULL[MONTHS[items[0].dataIndex]] || '',
            label: (ctx) => {
              if (ctx.dataset.type === 'line') return ''
              const count = ctx.parsed.y
              const density = count >= 5 ? 'Tinggi' : count >= 3 ? 'Sedang' : 'Rendah'
              return ` Program Aktif: ${count} (Kepadatan ${density})`
            },
          },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { family: 'Plus Jakarta Sans', size: 11, weight: '500' }, color: '#475569' } },
        y: { beginAtZero: true, suggestedMax: Math.max(7, stats.value.peakCount + 1), grid: { color: '#F1F5F9' }, ticks: { stepSize: 1, font: { family: 'JetBrains Mono', size: 11 }, color: '#64748B', callback: (val) => `${val} Prog` } },
      },
    },
  })
}

watch([programs, currentTab], async () => {
  if (currentTab.value === 'dashboard') {
    await nextTick()
    renderCharts()
  }
}, { deep: true })

async function loadSelectedYearData() {
  await Promise.all([fetchPrograms(), fetchVerification(), fetchSettings()])
}

onMounted(async () => {
  await fetchYears()
  await loadSelectedYearData()
  if (isAdmin.value) {
    await fetchUsers()
    currentTab.value = 'admin'
  }
  await nextTick()
  renderCharts()
})

onBeforeUnmount(() => {
  destroyCharts()
})

function openUpdateModal(program: Program) {
  editProgram.value = program
  editId.value = program.id
  editRealisasi.value = Number(program.realisasiGenap || 0)
  editStatus.value = program.status
  editBuktiFisik.value = program.buktiFisik || ''
  editLinkBukti.value = program.linkBukti || ''
  editCatatan.value = program.catatanEvaluasi || ''
  showUpdateModal.value = true
}

function closeUpdateModal() {
  showUpdateModal.value = false
  editProgram.value = null
  editId.value = null
}

function onRealisasiInput(event: Event) {
  syncRealisasi((event.target as HTMLInputElement).value)
}

function syncRealisasi(val: number | string) {
  let n = Number(val)
  if (Number.isNaN(n)) n = 0
  n = Math.max(0, Math.min(100, n))
  editRealisasi.value = n
  if (n === 100) editStatus.value = 'Selesai'
  else if (n > 0) editStatus.value = 'Dalam Proses'
  else editStatus.value = 'Direncanakan'
}

const editSelisih = computed(() => {
  const target = editProgram.value ? Number(editProgram.value.targetGenap || 100) : 100
  return Number(editRealisasi.value) - target
})

async function saveProgressUpdate() {
  if (!editId.value) return
  try {
    const updated = await $fetch<Program>(`/api/programs/${editId.value}`, {
      method: 'PUT',
      query: apiQuery(),
      body: {
        realisasiGenap: Number(editRealisasi.value),
        status: editStatus.value,
        buktiFisik: editBuktiFisik.value.trim(),
        linkBukti: editLinkBukti.value.trim(),
        catatanEvaluasi: editCatatan.value.trim(),
      },
    })
    const idx = programs.value.findIndex((p) => p.id === updated.id)
    if (idx !== -1) programs.value[idx] = { ...updated, bulanAktif: Array.isArray(updated.bulanAktif) ? (updated.bulanAktif as string[]) : [] }
    closeUpdateModal()
    showToast('Progres program kerja berhasil disimpan')
  } catch (err: any) {
    showToast(err?.data?.statusMessage || 'Gagal menyimpan progres')
  }
}

function openEditModal(program: Program) {
  editDetailId.value = program.id
  editNama.value = program.nama
  editPj.value = program.pj
  editKegiatan.value = program.kegiatan
  editLuaran.value = program.targetLuaran
  editBukti.value = program.buktiFisik
  editFokus.value = program.fokusPerbaikan
  editGanjil.value = Number(program.realisasiGanjil || 0)
  editTarget.value = Number(program.targetGenap || 100)
  showEditModal.value = true
}

function closeEditModal() {
  showEditModal.value = false
  editDetailId.value = null
}

async function saveEditProgram() {
  if (!editDetailId.value) return
  if (!editNama.value.trim() || !editPj.value.trim() || !editKegiatan.value.trim() || !editLuaran.value.trim() || !editBukti.value.trim() || !editFokus.value.trim()) {
    showToast('Lengkapi semua field wajib')
    return
  }
  try {
    const updated = await $fetch<Program>(`/api/programs/${editDetailId.value}`, {
      method: 'PUT',
      query: apiQuery(),
      body: {
        nama: editNama.value,
        pj: editPj.value,
        kegiatan: editKegiatan.value,
        targetLuaran: editLuaran.value,
        buktiFisik: editBukti.value,
        fokusPerbaikan: editFokus.value,
        realisasiGanjil: editGanjil.value,
        targetGenap: editTarget.value,
      },
    })
    const idx = programs.value.findIndex((p) => p.id === updated.id)
    if (idx !== -1) programs.value[idx] = { ...updated, bulanAktif: Array.isArray(updated.bulanAktif) ? (updated.bulanAktif as string[]) : [] }
    closeEditModal()
    showToast('Detail program berhasil diperbarui')
  } catch (err: any) {
    showToast(err?.data?.statusMessage || 'Gagal memperbarui program')
  }
}

function openAddModal() {
  addNama.value = ''
  addPj.value = ''
  addKegiatan.value = ''
  addLuaran.value = ''
  addBukti.value = ''
  addFokus.value = ''
  addGanjil.value = 0
  addTarget.value = 100
  addGenap.value = 0
  addMonths.value = []
  showAddModal.value = true
}

function closeAddModal() {
  showAddModal.value = false
}

async function saveNewProgram() {
  if (!addNama.value.trim() || !addPj.value.trim() || !addKegiatan.value.trim() || !addLuaran.value.trim() || !addBukti.value.trim() || !addFokus.value.trim()) {
    showToast('Lengkapi semua field wajib')
    return
  }
  try {
    const created = await $fetch<Program>('/api/programs', {
      method: 'POST',
      query: apiQuery(),
      body: {
        nama: addNama.value,
        pj: addPj.value,
        kegiatan: addKegiatan.value,
        targetLuaran: addLuaran.value,
        buktiFisik: addBukti.value,
        fokusPerbaikan: addFokus.value,
        realisasiGanjil: addGanjil.value,
        targetGenap: addTarget.value,
        realisasiGenap: addGenap.value,
        bulanAktif: addMonths.value,
      },
    })
    programs.value.push({ ...created, bulanAktif: Array.isArray(created.bulanAktif) ? (created.bulanAktif as string[]) : [] })
    closeAddModal()
    showToast('Program kerja baru berhasil ditambahkan')
  } catch (err: any) {
    showToast(err?.data?.statusMessage || 'Gagal menambah program')
  }
}

function openResetModal() {
  confirmTitle.value = 'Reset ke Data Awal'
  confirmMessage.value = `Seluruh perubahan progres, jadwal bulanan, program tambahan, dan tautan bukti fisik pada TA ${selectedYear.value?.tahunAjaran || ''} akan dikembalikan ke 7 program kerja awal. Arsip tahun lain tidak terpengaruh. Lanjutkan?`
  confirmActionLabel.value = 'Ya, Reset Data'
  confirmAction.value = async () => {
    try {
      const data = await $fetch<Program[]>('/api/programs/reset', { method: 'POST', query: apiQuery() })
      programs.value = data.map((p) => ({ ...p, bulanAktif: Array.isArray(p.bulanAktif) ? (p.bulanAktif as string[]) : [] }))
      resetTableFilters()
      showToast('Data dikembalikan ke pengaturan awal')
    } catch (err: any) {
      showToast(err?.data?.statusMessage || 'Gagal reset data')
    }
  }
  showConfirmModal.value = true
}

function confirmDeleteProgram(program: Program) {
  confirmTitle.value = 'Hapus Program Kerja'
  confirmMessage.value = `Program "${program.nama}" akan dihapus dari daftar evaluasi kurikulum. Tindakan ini tidak dapat dibatalkan.`
  confirmActionLabel.value = 'Hapus Program'
  confirmAction.value = async () => {
    try {
      await $fetch(`/api/programs/${program.id}`, { method: 'DELETE', query: apiQuery() })
      programs.value = programs.value.filter((p) => p.id !== program.id)
      showToast('Program kerja dihapus')
    } catch (err: any) {
      showToast(err?.data?.statusMessage || 'Gagal menghapus program')
    }
  }
  showConfirmModal.value = true
}

function closeConfirmModal() {
  showConfirmModal.value = false
  confirmAction.value = null
}

async function runConfirmAction() {
  if (confirmAction.value) await confirmAction.value()
  closeConfirmModal()
}

async function toggleScheduleMonth(program: Program, monthKey: string) {
  const set = new Set(program.bulanAktif || [])
  if (set.has(monthKey)) set.delete(monthKey)
  else set.add(monthKey)
  const bulanAktif = MONTHS.filter((m) => set.has(m))
  try {
    const updated = await $fetch<Program>(`/api/programs/${program.id}`, {
      method: 'PUT',
      query: apiQuery(),
      body: { bulanAktif },
    })
    const idx = programs.value.findIndex((p) => p.id === updated.id)
    if (idx !== -1) programs.value[idx] = { ...updated, bulanAktif: Array.isArray(updated.bulanAktif) ? (updated.bulanAktif as string[]) : [] }
    showToast(`Jadwal ${MONTH_FULL[monthKey]} diperbarui`)
  } catch (err: any) {
    showToast(err?.data?.statusMessage || 'Gagal memperbarui jadwal')
  }
}

function onTindakLanjutChange(program: Program, event: Event) {
  const value = (event.target as HTMLSelectElement).value
  updateTindakLanjut(program, value)
}

async function updateTindakLanjut(program: Program, value: string) {
  try {
    const updated = await $fetch<Program>(`/api/programs/${program.id}`, {
      method: 'PUT',
      query: apiQuery(),
      body: { statusTindakLanjut: value },
    })
    const idx = programs.value.findIndex((p) => p.id === updated.id)
    if (idx !== -1) programs.value[idx] = { ...updated, bulanAktif: Array.isArray(updated.bulanAktif) ? (updated.bulanAktif as string[]) : [] }
    showToast('Status tindak lanjut diperbarui')
  } catch (err: any) {
    showToast(err?.data?.statusMessage || 'Gagal memperbarui status tindak lanjut')
  }
}

function togglePrintPreview() {
  isPreviewOpen.value = !isPreviewOpen.value
}

function printOfficialReport() {
  if (verification.value.status !== 'VERIFIED') {
    showToast(verification.value.status === 'SUBMITTED'
      ? 'Laporan sedang menunggu verifikasi Kepala Madrasah'
      : 'Laporan resmi baru bisa dicetak setelah diajukan dan diverifikasi Kepala Madrasah')
    return
  }
  window.print()
}

function exportToCSV() {
  const headers = ['No', 'Komponen Program', 'Uraian Kegiatan', 'Target Luaran', 'Waktu Pelaksanaan', 'Bulan Aktif', 'Penanggung Jawab', 'Realisasi Ganjil (%)', 'Target Genap (%)', 'Realisasi Genap (%)', 'Selisih Target (%)', 'Delta Ganjil-Genap (%)', 'Status', 'Bukti Fisik', 'Tautan Dokumen', 'Fokus Perbaikan Genap', 'Status Tindak Lanjut', 'Catatan Evaluasi']
  const csvEscape = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`
  const rows = programs.value.map((p, idx) => {
    const selisih = Number(p.realisasiGenap || 0) - Number(p.targetGenap || 100)
    const delta = Number(p.realisasiGenap || 0) - Number(p.realisasiGanjil || 0)
    return [idx + 1, p.nama, p.kegiatan, p.targetLuaran, p.waktu, (p.bulanAktif || []).join(', '), p.pj, p.realisasiGanjil, p.targetGenap, p.realisasiGenap, selisih, delta, p.status, p.buktiFisik, p.linkBukti || '', p.fokusPerbaikan, p.statusTindakLanjut, p.catatanEvaluasi || ''].map(csvEscape).join(',')
  })
  const csvContent = '\uFEFF' + [headers.map(csvEscape).join(','), ...rows].join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `Evaluasi_Kurikulum_MA_Al_Ikhlas_${String(selectedYear.value?.tahunAjaran || 'TA').replace('/', '-')}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
  showToast('Data berhasil diekspor ke CSV')
}

const reportRows = computed(() => programs.value.map((p, idx) => {
  const selisih = Number(p.realisasiGenap || 0) - Number(p.targetGenap || 100)
  const delta = Number(p.realisasiGenap || 0) - Number(p.realisasiGanjil || 0)
  return { ...p, no: idx + 1, selisih, delta }
}))

function formatSignedPercent(n: number) {
  return `${n > 0 ? '+' : ''}${n.toFixed ? n.toFixed(1) : n}%`
}
</script>

<template>
  <div class="min-h-screen bg-light-surface text-light-on-surface font-body flex flex-col lg:flex-row">
    <!-- Sidebar Desktop -->
    <aside class="no-print hidden lg:flex lg:flex-col lg:justify-between w-64 shrink-0 bg-light-surface-container-lowest border-r border-light-outline-variant/60 min-h-screen sticky top-0">
      <div class="p-6 space-y-6">
        <button type="button" @click="switchTab('dashboard')" class="flex items-center gap-3 text-left w-full rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary">
          <span class="w-10 h-10 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[22px]" aria-hidden="true">menu_book</span>
          </span>
          <span class="min-w-0">
            <span class="block font-headline text-base font-semibold text-light-on-surface leading-tight">SIM Kurikulum</span>
            <span class="block text-xs text-light-on-surface-variant truncate">MA Al Ikhlas Karawang</span>
          </span>
        </button>

        <div class="px-3 py-2.5 rounded bg-light-surface-container-low border border-light-outline-variant/50 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] text-light-on-surface-variant">Tahun ajaran</span>
            <span :class="['text-[10px] font-semibold px-2 py-0.5 rounded border', isActiveYear ? 'bg-light-secondary-container text-light-primary border-light-primary/20' : 'bg-warning-container text-on-warning-container border-warning/20']">
              {{ isActiveYear ? 'Aktif' : 'Arsip' }}
            </span>
          </div>
          <select :value="selectedYearId ?? ''" @change="switchYear(Number(($event.target as HTMLSelectElement).value))" class="w-full px-2.5 py-2 text-xs border border-light-outline-variant rounded bg-light-surface-container-lowest text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary">
            <option v-for="y in years" :key="y.id" :value="y.id">{{ y.tahunAjaran }}{{ y.isActive ? ' (Aktif)' : ' (Arsip)' }}</option>
          </select>
        </div>

        <nav aria-label="Navigasi utama" class="space-y-1.5">
          <p class="px-3 pb-1 text-[11px] font-medium text-light-on-surface-variant">Menu</p>
          <button type="button" @click="switchTab('dashboard')" :class="['w-full flex items-center gap-3 px-3.5 py-2.5 rounded text-left transition-colors duration-150', currentTab === 'dashboard' ? 'bg-light-secondary-container text-light-on-secondary-container' : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface']">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">dashboard</span>
            <span class="text-sm font-medium">Dashboard</span>
          </button>
          <button type="button" @click="switchTab('matriks')" :class="['w-full flex items-center gap-3 px-3.5 py-2.5 rounded text-left transition-colors duration-150', currentTab === 'matriks' ? 'bg-light-secondary-container text-light-on-secondary-container' : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface']">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">table_chart</span>
            <span class="text-sm font-medium">Matriks Kinerja</span>
          </button>
          <button type="button" @click="switchTab('jadwal')" :class="['w-full flex items-center gap-3 px-3.5 py-2.5 rounded text-left transition-colors duration-150', currentTab === 'jadwal' ? 'bg-light-secondary-container text-light-on-secondary-container' : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface']">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">calendar_month</span>
            <span class="text-sm font-medium">Jadwal Bulanan</span>
          </button>
          <button type="button" @click="switchTab('evaluasi')" :class="['w-full flex items-center gap-3 px-3.5 py-2.5 rounded text-left transition-colors duration-150', currentTab === 'evaluasi' ? 'bg-light-secondary-container text-light-on-secondary-container' : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface']">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">assessment</span>
            <span class="text-sm font-medium">Evaluasi &amp; Laporan</span>
          </button>
          <button v-if="isAdmin" type="button" @click="switchTab('admin')" :class="['w-full flex items-center gap-3 px-3.5 py-2.5 rounded text-left transition-colors duration-150', currentTab === 'admin' ? 'bg-light-secondary-container text-light-on-secondary-container' : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface']">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">settings</span>
            <span class="text-sm font-medium">Pengaturan</span>
          </button>
        </nav>
      </div>

      <div class="p-6 border-t border-light-surface-container-high space-y-4">
        <div class="space-y-2.5">
          <div>
            <p class="text-[11px] text-light-on-surface-variant">Masuk sebagai</p>
            <p class="text-sm font-medium text-light-on-surface">{{ auth?.name }}</p>
            <p class="text-[11px] text-light-on-surface-variant">{{ roleLabel(auth?.role) }}</p>
          </div>
          <div class="pt-1">
            <p class="text-[11px] text-light-on-surface-variant">Kepala Madrasah</p>
            <p class="text-xs font-medium text-light-on-surface">{{ INSTITUTION.kepalaMadrasah }}</p>
          </div>
          <div>
            <p class="text-[11px] text-light-on-surface-variant">Wakasek Kurikulum</p>
            <p class="text-xs font-medium text-light-on-surface">{{ INSTITUTION.wakasekKurikulum }}</p>
          </div>
        </div>
        <button type="button" @click="doLogout" class="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors text-sm font-medium">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">logout</span>
          <span>Keluar</span>
        </button>
      </div>
    </aside>

    <!-- Mobile Header -->
    <header class="no-print lg:hidden sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant/60">
      <div class="px-4 h-14 flex items-center justify-between gap-4">
        <button type="button" @click="switchTab('dashboard')" class="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0">
          <span class="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">menu_book</span>
          </span>
          <span class="font-headline text-base font-semibold text-light-on-surface">SIM Kurikulum</span>
        </button>
        <div class="flex items-center gap-2">
          <select :value="selectedYearId ?? ''" @change="switchYear(Number(($event.target as HTMLSelectElement).value))" class="px-2 py-1.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant text-xs max-w-[140px]">
            <option v-for="y in years" :key="y.id" :value="y.id">{{ y.tahunAjaran }}{{ y.isActive ? '' : ' (Arsip)' }}</option>
          </select>
          <button type="button" @click="doLogout" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low text-xs font-medium">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">logout</span>
            <span>Keluar</span>
          </button>
        </div>
      </div>
      <div class="border-t border-light-surface-container-high bg-light-surface-container-low overflow-x-auto">
        <div class="flex items-center px-4 gap-4 min-w-max">
          <button type="button" @click="switchTab('dashboard')" :class="['py-2.5 border-b-2 text-sm whitespace-nowrap', currentTab === 'dashboard' ? 'border-light-primary text-light-primary font-medium' : 'border-transparent text-light-on-surface-variant']">Dashboard</button>
          <button type="button" @click="switchTab('matriks')" :class="['py-2.5 border-b-2 text-sm whitespace-nowrap', currentTab === 'matriks' ? 'border-light-primary text-light-primary font-medium' : 'border-transparent text-light-on-surface-variant']">Matriks</button>
          <button type="button" @click="switchTab('jadwal')" :class="['py-2.5 border-b-2 text-sm whitespace-nowrap', currentTab === 'jadwal' ? 'border-light-primary text-light-primary font-medium' : 'border-transparent text-light-on-surface-variant']">Jadwal</button>
          <button type="button" @click="switchTab('evaluasi')" :class="['py-2.5 border-b-2 text-sm whitespace-nowrap', currentTab === 'evaluasi' ? 'border-light-primary text-light-primary font-medium' : 'border-transparent text-light-on-surface-variant']">Evaluasi</button>
          <button v-if="isAdmin" type="button" @click="switchTab('admin')" :class="['py-2.5 border-b-2 text-sm whitespace-nowrap', currentTab === 'admin' ? 'border-light-primary text-light-primary font-medium' : 'border-transparent text-light-on-surface-variant']">Pengaturan</button>
        </div>
      </div>
    </header>

    <div class="flex-1 min-w-0 flex flex-col">
    <main class="flex-1 max-w-[1440px] mx-auto w-full px-4 md:px-6 py-6 md:py-8 space-y-6 no-print">
      <div class="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-4 pb-5 border-b border-light-outline-variant/60 no-print">
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container text-[11px] font-medium">
              Bidang Kurikulum · {{ INSTITUTION.namaMadrasah }}
            </span>
            <span class="font-mono text-[11px] text-light-on-surface-variant tabular-nums">TA {{ selectedYear?.tahunAjaran || '-' }}</span>
            <span v-if="selectedYear && !isActiveYear" class="inline-flex items-center px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container border border-warning/20 text-[11px] font-medium">Arsip, hanya lihat/cetak</span>
          </div>
          <h1 class="font-headline text-2xl md:text-[28px] md:leading-9 font-semibold text-light-on-surface tracking-tight">Kontrol, Evaluasi, dan Analisis Kinerja Program Kerja</h1>
          <p class="text-sm text-light-on-surface-variant">Dasar: Permendikdasmen Nomor 11 Tahun 2025 tentang Pemenuhan Beban Kerja Guru</p>
        </div>
        <div class="flex items-center gap-3 shrink-0">
          <div class="hidden sm:block text-right mr-1">
            <p class="text-xs font-medium text-light-on-surface">{{ auth?.name }}</p>
            <p class="text-[11px] text-light-on-surface-variant">{{ roleLabel(auth?.role) }}</p>
          </div>
          <button v-if="canEdit && dataEditable" type="button" @click="openAddModal" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 whitespace-nowrap">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
            <span>Tambah Program</span>
          </button>
        </div>
      </div>

      <div v-if="!isActiveYear && selectedYear" class="no-print bg-warning-container/60 border border-warning/20 text-on-warning-container text-sm rounded px-4 py-3 flex items-start gap-2">
        <span class="material-symbols-outlined text-[18px] mt-0.5" aria-hidden="true">inventory_2</span>
        <p><span class="font-semibold">Arsip TA {{ selectedYear.tahunAjaran }}.</span> Data hanya bisa dilihat, dicetak, dan diekspor. Untuk mengubah data, kembali ke tahun ajaran aktif.</p>
      </div>

      <div v-if="loadError" class="no-print bg-light-error-container/30 border border-light-error/20 text-light-error text-sm rounded px-4 py-3">
        {{ loadError }} <button class="underline ml-2" @click="loadSelectedYearData">Coba lagi</button>
      </div>
      <div v-if="loading" class="no-print text-sm text-light-on-surface-variant py-8">Memuat data program kerja...</div>

      <!-- TAB 1: DASHBOARD -->
      <section v-show="!loading && currentTab === 'dashboard'" class="space-y-6">
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div class="bg-light-surface-container-lowest border border-light-outline-variant/60/80 rounded-2xl p-5 space-y-3">
            <p class="text-sm text-light-on-surface-variant">Total program</p>
            <div class="flex items-baseline gap-2">
              <span class="text-3xl font-semibold text-light-on-surface font-mono tabular-nums">{{ stats.total }}</span>
              <span class="text-sm text-light-on-surface-variant">program</span>
            </div>
            <p class="text-xs text-light-on-surface-variant">Puncak jadwal: {{ MONTH_FULL[stats.peakMonth] }} ({{ stats.peakCount }})</p>
          </div>

          <div class="bg-light-surface-container-lowest border border-light-outline-variant/60/80 rounded-2xl p-5 space-y-3">
            <div class="flex items-center justify-between gap-3">
              <p class="text-sm text-light-on-surface-variant">Rata-rata realisasi genap</p>
              <span class="text-xs font-mono tabular-nums text-light-outline">target {{ stats.avgTargetGenap.toFixed(0) }}%</span>
            </div>
            <div class="flex items-baseline gap-2">
              <span class="text-3xl font-semibold text-light-primary font-mono tabular-nums">{{ stats.avgGenap.toFixed(1) }}%</span>
            </div>
            <div class="w-full h-1.5 bg-light-surface-container rounded-full overflow-hidden">
              <div class="h-full bg-emerald-600 rounded-full" :style="{ width: Math.min(100, Math.max(0, stats.avgGenap)) + '%' }"></div>
            </div>
          </div>

          <div class="bg-light-surface-container-lowest border border-light-outline-variant/60/80 rounded-2xl p-5 space-y-3">
            <p class="text-sm text-light-on-surface-variant">Status pelaksanaan</p>
            <div class="flex items-end gap-5 pt-1">
              <div><div class="text-2xl font-semibold text-light-primary font-mono tabular-nums">{{ stats.selesai }}</div><div class="text-[11px] text-light-on-surface-variant mt-0.5">Selesai</div></div>
              <div><div class="text-2xl font-semibold text-warning font-mono tabular-nums">{{ stats.proses }}</div><div class="text-[11px] text-light-on-surface-variant mt-0.5">Proses</div></div>
              <div><div class="text-2xl font-semibold text-light-on-surface-variant font-mono tabular-nums">{{ stats.rencana }}</div><div class="text-[11px] text-light-on-surface-variant mt-0.5">Rencana</div></div>
            </div>
            <p class="text-xs text-light-on-surface-variant">{{ stats.selesai === stats.total && stats.total > 0 ? 'Semua program selesai.' : `${stats.total - stats.selesai} program masih dipantau.` }}</p>
          </div>

          <div class="bg-light-surface-container-lowest border border-light-outline-variant/60/80 rounded-2xl p-5 space-y-3">
            <p class="text-sm text-light-on-surface-variant">Selisih dari semester ganjil</p>
            <div class="flex items-baseline gap-2">
              <span :class="['text-3xl font-semibold font-mono tabular-nums', stats.deltaVsGanjil >= 0 ? 'text-light-primary' : 'text-warning']">{{ stats.deltaVsGanjil >= 0 ? '+' : '' }}{{ stats.deltaVsGanjil.toFixed(1) }}%</span>
            </div>
            <p class="text-xs text-light-on-surface-variant">Rata-rata ganjil {{ stats.avgGanjil.toFixed(1) }}%</p>
          </div>
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div class="xl:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant/60/80 rounded-2xl p-5 md:p-6">
            <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
              <div>
                <h2 class="text-sm font-semibold text-light-on-surface">Capaian per program</h2>
                <p class="text-xs text-light-on-surface-variant mt-0.5">Ganjil, target genap, dan realisasi genap</p>
              </div>
              <div class="flex items-center gap-3 text-[11px] text-light-on-surface-variant shrink-0">
                <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-slate-400"></span>Ganjil</span>
                <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-emerald-200 border border-emerald-300"></span>Target Genap</span>
                <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-light-primary"></span>Realisasi Genap</span>
              </div>
            </div>
            <div class="h-[320px] md:h-[360px]"><canvas ref="chartComparisonEl"></canvas></div>
          </div>

          <div class="bg-light-surface-container-lowest border border-light-outline-variant/60/80 rounded-2xl p-5 md:p-6">
            <div class="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 class="text-sm font-semibold text-light-on-surface">Kepadatan jadwal</h2>
                <p class="text-xs text-light-on-surface-variant mt-0.5">Program aktif per bulan</p>
              </div>
              <span class="text-[11px] font-mono tabular-nums font-medium text-light-primary bg-light-secondary-container px-2 py-1 rounded border border-light-primary/10">Puncak: {{ MONTH_FULL[stats.peakMonth] }} ({{ stats.peakCount }} Program)</span>
            </div>
            <div class="h-[320px] md:h-[360px]"><canvas ref="chartWorkloadEl"></canvas></div>
            <p class="text-[11px] text-light-on-surface-variant mt-3">Keterangan: <span class="font-medium text-light-on-surface-variant">Tinggi</span> = ≥ 5 program, <span class="font-medium text-light-on-surface-variant">Sedang</span> = 3–4, <span class="font-medium text-light-on-surface-variant">Rendah</span> = 1–2.</p>
          </div>
        </div>
        <div class="bg-light-surface-container-lowest border border-light-outline-variant/60/80 rounded-2xl overflow-hidden">
          <div class="px-5 md:px-6 py-4 border-b border-light-surface-container-high flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-semibold text-light-on-surface">Prioritas dan tindak lanjut</h2>
              <p class="text-xs text-light-on-surface-variant mt-0.5">Ringkasan otomatis dari capaian program</p>
            </div>
          </div>

          <div class="p-5 md:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
            <div class="space-y-2">
              <h3 class="text-xs font-bold text-light-on-surface">Program dengan Gap Target Terbesar</h3>
              <p class="text-[11px] text-light-on-surface-variant">Urutan prioritas berdasarkan selisih terhadap target Semester Genap</p>
              <div class="pt-1">
                <template v-if="gapPrograms.length > 0">
                  <div v-for="p in gapPrograms" :key="p.id" class="flex items-start justify-between gap-3 py-2.5 border-b border-light-surface-container-high last:border-b-0">
                    <div class="min-w-0">
                      <p class="text-xs font-semibold text-light-on-surface truncate">{{ p.idx }}. {{ p.nama }}</p>
                      <p class="text-[11px] text-light-on-surface-variant mt-0.5">Realisasi {{ p.realisasiGenap }}% dari target {{ p.targetGenap }}%</p>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      <span class="text-xs font-mono tabular-nums font-semibold text-light-error">{{ p.gap }}%</span>
                      <button type="button" @click="openUpdateModal(p)" class="text-[11px] font-semibold text-light-primary hover:underline">Update</button>
                    </div>
                  </div>
                </template>
                <p v-else class="text-xs text-light-primary font-medium py-2">Seluruh program kerja telah memenuhi 100% target Semester Genap.</p>
              </div>
            </div>

            <div class="space-y-2 lg:border-x lg:border-light-outline-variant/60 lg:px-6">
              <h3 class="text-xs font-bold text-light-on-surface">Pengawasan Ketat (Capaian Ganjil &lt; 90%)</h3>
              <p class="text-[11px] text-light-on-surface-variant">Program prioritas pencegahan deviasi berulang dari semester sebelumnya</p>
              <div class="pt-1">
                <template v-if="lowGanjilPrograms.length > 0">
                  <div v-for="p in lowGanjilPrograms" :key="p.id" class="py-2.5 border-b border-light-surface-container-high last:border-b-0 space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-xs font-semibold text-light-on-surface">{{ p.idx }}. {{ p.nama }}</span>
                      <span class="text-xs font-mono tabular-nums font-semibold text-warning">Ganjil {{ p.realisasiGanjil }}%</span>
                    </div>
                    <p class="text-[11px] text-light-on-surface-variant leading-relaxed">Fokus Genap: {{ p.fokusPerbaikan }}</p>
                  </div>
                </template>
                <p v-else class="text-xs text-light-on-surface-variant py-2">Tidak ada program dengan capaian semester ganjil di bawah 90%.</p>
              </div>
            </div>

            <div class="space-y-2">
              <h3 class="text-xs font-bold text-light-on-surface">Rekomendasi Tindak Lanjut</h3>
              <p class="text-[11px] font-medium text-light-primary">{{ recommendation.title }} · Rata-rata saat ini {{ stats.avgGenap.toFixed(1) }}%</p>
              <ul class="pt-1 space-y-2 text-xs text-light-on-surface-variant list-disc pl-4 leading-relaxed">
                <li v-for="(rec, i) in recommendation.items" :key="i">{{ rec }}</li>
              </ul>
            </div>
          </div>
        </div>
      </section>
      <!-- TAB 2: MATRIKS KINERJA -->
      <section v-show="!loading && currentTab === 'matriks'" class="space-y-4">
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 class="text-lg font-bold text-light-on-surface">Matriks Kinerja Per Semester</h2>
            <p class="text-sm text-light-on-surface-variant mt-0.5">Kontrol pelaksanaan 7 program kerja, target, realisasi, selisih, dan bukti fisik.</p>
          </div>
          <button v-if="canEdit && dataEditable" type="button" @click="openResetModal" class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant rounded hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-150 self-start md:self-auto">
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /></svg>
            <span>Reset ke Data Awal</span>
          </button>
        </div>

        <div class="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-md p-4 flex flex-col lg:flex-row lg:items-center gap-4">
          <div class="flex flex-col gap-1.5">
            <span class="text-[11px] font-semibold text-light-on-surface-variant uppercase tracking-wide">Filter Status</span>
            <div class="inline-flex items-center p-1 bg-light-surface-container rounded gap-1 self-start">
              <button v-for="s in (['Semua','Direncanakan','Dalam Proses','Selesai'] as const)" :key="s" type="button" @click="setStatusFilter(s)" :class="['px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150', activeStatusFilter === s ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm' : 'text-light-on-surface-variant hover:text-light-on-surface']">{{ s }}</button>
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="filter-month" class="text-[11px] font-semibold text-light-on-surface-variant uppercase tracking-wide">Bulan Aktif</label>
            <select id="filter-month" v-model="filterMonth" class="px-3 py-2 text-sm text-light-on-surface bg-light-surface-container-lowest border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary focus:border-light-primary min-w-[180px]">
              <option value="Semua">Semua Bulan</option>
              <optgroup :label="`Semester Ganjil (Jul–Des ${yearStart})`">
                <option value="Jul">Juli {{ yearStart }}</option>
                <option value="Agu">Agustus {{ yearStart }}</option>
                <option value="Sep">September {{ yearStart }}</option>
                <option value="Okt">Oktober {{ yearStart }}</option>
                <option value="Nov">November {{ yearStart }}</option>
                <option value="Des">Desember {{ yearStart }}</option>
              </optgroup>
              <optgroup :label="`Semester Genap (Jan–Jun ${yearEnd})`">
                <option value="Jan">Januari {{ yearEnd }}</option>
                <option value="Feb">Februari {{ yearEnd }}</option>
                <option value="Mar">Maret {{ yearEnd }}</option>
                <option value="Apr">April {{ yearEnd }}</option>
                <option value="Mei">Mei {{ yearEnd }}</option>
                <option value="Jun">Juni {{ yearEnd }}</option>
              </optgroup>
            </select>
          </div>

          <div class="flex flex-col gap-1.5 flex-1 lg:max-w-sm">
            <label for="search-keyword" class="text-[11px] font-semibold text-light-on-surface-variant uppercase tracking-wide">Pencarian</label>
            <div class="relative">
              <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-light-outline">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
              </div>
              <input id="search-keyword" v-model="searchKeyword" type="text" placeholder="Cari program, PJ, atau kata kunci..." class="w-full pl-9 pr-3 py-2 text-sm text-light-on-surface bg-light-surface-container-lowest border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary focus:border-light-primary placeholder:text-light-outline" />
            </div>
          </div>

          <div class="lg:ml-auto lg:self-end">
            <button type="button" @click="resetTableFilters" class="text-xs font-medium text-light-on-surface-variant hover:text-light-on-surface underline underline-offset-2">Bersihkan filter</button>
          </div>
        </div>

        <div class="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-md overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse min-w-[1180px]">
              <thead>
                <tr class="bg-light-surface-container-low border-b border-light-outline-variant/60 text-[11px] font-semibold tracking-wide text-light-on-surface-variant uppercase">
                  <th class="py-3 px-4 w-12 text-center">No</th>
                  <th class="py-3 px-4 min-w-[260px]">Komponen Program &amp; Uraian Kegiatan</th>
                  <th class="py-3 px-4 min-w-[200px]">Target / Output Luaran</th>
                  <th class="py-3 px-4 min-w-[170px]">Waktu &amp; Penanggung Jawab</th>
                  <th class="py-3 px-3 w-20 text-right">Target</th>
                  <th class="py-3 px-4 w-40">Realisasi Genap</th>
                  <th class="py-3 px-3 w-20 text-right">Selisih</th>
                  <th class="py-3 px-4 w-32">Status</th>
                  <th class="py-3 px-4 min-w-[180px]">Bukti Fisik / Dokumen</th>
                  <th class="py-3 px-4 w-32 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-light-surface-container-high text-xs">
                <tr v-for="p in filteredPrograms" :key="p.id" class="hover:bg-light-surface-container-low transition-colors align-top">
                  <td class="py-3.5 px-4 text-center font-mono tabular-nums font-semibold text-light-on-surface-variant">{{ p.nomorUrut }}</td>
                  <td class="py-3.5 px-4 space-y-1">
                    <div class="font-semibold text-light-on-surface leading-snug">{{ p.nama }}</div>
                    <p class="text-[11px] text-light-on-surface-variant leading-relaxed">{{ p.kegiatan }}</p>
                    <p v-if="p.catatanEvaluasi" class="text-[11px] text-light-primary bg-light-secondary-container border border-light-primary/20 rounded px-2 py-1 mt-1">Catatan: {{ p.catatanEvaluasi }}</p>
                  </td>
                  <td class="py-3.5 px-4 text-light-on-surface-variant leading-relaxed">{{ p.targetLuaran }}</td>
                  <td class="py-3.5 px-4 space-y-1">
                    <div class="font-medium text-light-on-surface">{{ p.waktu }}</div>
                    <div class="text-[11px] text-light-on-surface-variant leading-relaxed">{{ p.pj }}</div>
                  </td>
                  <td class="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-light-on-surface-variant">{{ p.targetGenap }}%</td>
                  <td class="py-3.5 px-4">
                    <div class="space-y-1.5">
                      <div class="flex items-center justify-between font-mono tabular-nums font-semibold text-light-on-surface"><span>{{ p.realisasiGenap }}%</span></div>
                      <div class="w-full h-2 bg-light-surface-container rounded-full overflow-hidden">
                        <div :class="['h-full rounded-full transition-all duration-200', p.realisasiGenap >= 100 ? 'bg-light-primary' : (p.realisasiGenap > 0 ? 'bg-emerald-600' : 'bg-slate-300')]" :style="{ width: Math.min(100, Math.max(0, p.realisasiGenap)) + '%' }"></div>
                      </div>
                    </div>
                  </td>
                  <td :class="['py-3.5 px-3 text-right font-mono tabular-nums font-semibold', (p.realisasiGenap - p.targetGenap) >= 0 ? 'text-light-primary' : ((p.realisasiGenap - p.targetGenap) <= -50 ? 'text-light-error' : 'text-warning')]">
                    {{ (p.realisasiGenap - p.targetGenap) > 0 ? '+' : '' }}{{ p.realisasiGenap - p.targetGenap }}%
                  </td>
                  <td class="py-3.5 px-4">
                    <span :class="['inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold border rounded-md whitespace-nowrap', getStatusBadge(p.status).bg]">
                      <svg v-if="getStatusBadge(p.status).icon === 'check'" class="w-3.5 h-3.5 text-light-primary shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                      <svg v-else-if="getStatusBadge(p.status).icon === 'clock'" class="w-3.5 h-3.5 text-warning shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                      <svg v-else class="w-3.5 h-3.5 text-light-on-surface-variant shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>
                      <span>{{ p.status }}</span>
                    </span>
                  </td>
                  <td class="py-3.5 px-4 space-y-1">
                    <div class="text-light-on-surface-variant font-medium leading-snug">{{ p.buktiFisik }}</div>
                    <a v-if="p.linkBukti && /^https?:\/\//i.test(p.linkBukti)" :href="p.linkBukti" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-[11px] font-semibold text-light-primary hover:underline">
                      <span>Buka Dokumen</span>
                      <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>
                    </a>
                    <span v-else class="text-[11px] text-light-outline">Belum ada tautan</span>
                  </td>
                  <td class="py-3.5 px-4 text-right">
                    <div v-if="canEdit && dataEditable" class="inline-flex items-center justify-end gap-1.5">
                      <button type="button" @click="openUpdateModal(p)" class="px-2.5 py-1.5 text-[11px] font-semibold text-light-primary bg-light-secondary-container border border-light-primary/20 rounded-md hover:bg-light-secondary-container transition-colors whitespace-nowrap">Progres</button>
                      <button type="button" @click="openEditModal(p)" class="px-2.5 py-1.5 text-[11px] font-semibold text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant rounded-md hover:bg-light-surface-container-low transition-colors whitespace-nowrap">Edit</button>
                      <button type="button" @click="confirmDeleteProgram(p)" aria-label="Hapus program" class="p-1.5 text-light-outline hover:text-light-error rounded-md hover:bg-light-error-container/30 transition-colors">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                      </button>
                    </div>
                    <span v-else class="text-[11px] text-light-outline">Akses lihat saja</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-if="filteredPrograms.length === 0" class="px-6 py-12 text-center">
            <p class="text-sm font-medium text-light-on-surface-variant">Tidak ada program kerja yang sesuai dengan filter.</p>
            <p class="text-xs text-light-on-surface-variant mt-1">Coba ubah filter status, bulan, atau kata kunci pencarian.</p>
          </div>
        </div>
        <p class="text-[11px] text-light-on-surface-variant">Catatan: Perubahan progres, status, tautan dokumen, dan catatan evaluasi disimpan ke database MariaDB melalui API server.</p>
      </section>
      <!-- TAB 3: JADWAL BULANAN -->
      <section v-show="!loading && currentTab === 'jadwal'" class="space-y-4">
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 class="text-lg font-bold text-light-on-surface">Matriks Jadwal &amp; Beban Kerja Bulanan</h2>
            <p class="text-sm text-light-on-surface-variant mt-0.5">Pemetaan distribusi aktivitas per bulan untuk mengidentifikasi kepadatan beban kerja (Semester Ganjil: Jul–Des {{ yearStart }}, Semester Genap: Jan–Jun {{ yearEnd }}).</p>
          </div>
          <div class="inline-flex items-center p-1 bg-light-surface-container rounded gap-1 self-start">
            <button type="button" @click="scheduleSemester = 'Ganjil'" :class="['px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150', scheduleSemester === 'Ganjil' ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm' : 'text-light-on-surface-variant hover:text-light-on-surface']">Semester Ganjil (Jul–Des)</button>
            <button type="button" @click="scheduleSemester = 'Genap'" :class="['px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150', scheduleSemester === 'Genap' ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm' : 'text-light-on-surface-variant hover:text-light-on-surface']">Semester Genap (Jan–Jun)</button>
          </div>
        </div>

        <div class="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-md overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse min-w-[860px]">
              <thead>
                <tr class="bg-light-surface-container-low border-b border-light-outline-variant/60 text-[11px] font-semibold tracking-wide text-light-on-surface-variant uppercase">
                  <th class="py-3 px-4 w-12 text-center">No</th>
                  <th class="py-3 px-4 min-w-[320px]">Komponen Program Kerja</th>
                  <th v-for="m in scheduleMonths" :key="m" class="py-3 px-2 text-center w-16">{{ m }}</th>
                  <th class="py-3 px-4 text-right w-28">Total Bulan</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-light-surface-container-high text-xs">
                <tr v-for="(p, index) in programs" :key="p.id" class="hover:bg-light-surface-container-low/60 transition-colors">
                  <td class="py-3 px-4 text-center font-mono tabular-nums font-semibold text-light-on-surface-variant">{{ index + 1 }}</td>
                  <td class="py-3 px-4">
                    <div class="font-semibold text-light-on-surface">{{ p.nama }}</div>
                    <div class="text-[11px] text-light-on-surface-variant">{{ p.waktu }}</div>
                  </td>
                  <td v-for="m in scheduleMonths" :key="m" class="py-3 px-2 text-center">
                    <button type="button" @click="canEdit && dataEditable && toggleScheduleMonth(p, m)" :disabled="!canEdit || !dataEditable" :aria-label="`Toggle ${MONTH_FULL[m]} untuk ${p.nama}`" :aria-pressed="p.bulanAktif.includes(m)" :class="['w-10 h-9 mx-auto rounded border inline-flex items-center justify-center transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary', p.bulanAktif.includes(m) ? 'bg-light-primary border-emerald-700 text-white hover:bg-light-primary' : 'bg-light-surface-container-lowest border-light-outline-variant/60 text-light-outline-variant hover:border-light-outline-variant hover:text-light-on-surface-variant', (!canEdit || !dataEditable) ? 'opacity-70 cursor-not-allowed' : '']">
                      <svg v-if="p.bulanAktif.includes(m)" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                      <span v-else class="text-xs text-light-outline">-</span>
                    </button>
                  </td>
                  <td class="py-3 px-4 text-right font-mono tabular-nums font-medium text-light-on-surface-variant">{{ p.bulanAktif.filter(m => (scheduleMonths as string[]).includes(m)).length }} Bulan</td>
                </tr>
              </tbody>
              <tfoot class="bg-light-surface-container-low border-t border-light-outline-variant/60 text-xs font-semibold">
                <tr>
                  <td class="py-3 px-4"></td>
                  <td class="py-3 px-4 text-light-on-surface">Total Program Aktif per Bulan</td>
                  <td v-for="m in scheduleMonths" :key="m" class="py-3 px-2 text-center font-mono tabular-nums text-light-on-surface text-sm">{{ stats.monthlyCounts[m] || 0 }}</td>
                  <td class="py-3 px-4 text-right font-mono tabular-nums text-light-on-surface-variant">Max {{ Math.max(0, ...scheduleMonths.map(m => stats.monthlyCounts[m] || 0)) }}</td>
                </tr>
                <tr class="border-t border-light-outline-variant/60 bg-light-surface-container-lowest">
                  <td class="py-2.5 px-4"></td>
                  <td class="py-2.5 px-4 text-light-on-surface-variant font-medium">Indikator Kepadatan Kerja</td>
                  <td v-for="m in scheduleMonths" :key="m" class="py-2.5 px-2 text-center">
                    <span :class="['inline-block px-2 py-0.5 text-[11px] font-semibold border rounded', (stats.monthlyCounts[m] || 0) >= 5 ? 'text-light-primary bg-light-secondary-container border-light-primary/20' : ((stats.monthlyCounts[m] || 0) >= 3 ? 'text-on-warning-container bg-warning-container border-warning/20' : 'text-light-on-surface-variant bg-light-surface-container border-light-outline-variant/60')]">
                      {{ (stats.monthlyCounts[m] || 0) >= 5 ? 'Tinggi' : ((stats.monthlyCounts[m] || 0) >= 3 ? 'Sedang' : 'Rendah') }}
                    </span>
                  </td>
                  <td class="py-2.5 px-4 text-right text-[11px] text-light-on-surface-variant">Semester {{ scheduleSemester }}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div class="flex items-start gap-3 p-4 bg-light-secondary-container border border-light-primary/10 rounded-md text-xs text-emerald-900">
          <svg class="w-4 h-4 text-light-primary shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></svg>
          <p class="leading-relaxed"><span class="font-semibold">Petunjuk:</span> Klik kotak bulan untuk menandai aktif/tidak aktif. Perubahan jadwal tersimpan ke database dan otomatis memperbarui grafik kepadatan beban kerja pada Dashboard.</p>
        </div>
      </section>
      <!-- TAB 4: EVALUASI & LAPORAN -->
      <section v-show="!loading && currentTab === 'evaluasi'" class="space-y-4">
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 no-print">
          <div>
            <h2 class="text-lg font-bold text-light-on-surface">Evaluasi Komparasi Ganjil–Genap &amp; Laporan Resmi</h2>
            <p class="text-sm text-light-on-surface-variant mt-0.5">Perbandingan capaian antar semester, fokus perbaikan, dan status tindak lanjut program kerja.</p>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <button type="button" @click="exportToCSV" class="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant rounded hover:bg-light-surface-container-low transition-colors duration-150">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
              <span>Ekspor CSV</span>
            </button>
            <button type="button" @click="togglePrintPreview" class="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant rounded hover:bg-light-surface-container-low transition-colors duration-150">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
              <span>{{ isPreviewOpen ? 'Kembali ke Tabel Interaktif' : 'Pratinjau Format Cetak' }}</span>
            </button>
            <button type="button" @click="printOfficialReport" :disabled="verification.status !== 'VERIFIED'" :title="verification.status !== 'VERIFIED' ? 'Laporan resmi dapat dicetak setelah diverifikasi Kepala Madrasah' : 'Cetak laporan resmi'" class="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-light-on-primary bg-light-primary rounded hover:bg-light-primary-container transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-light-primary">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>
              <span>Cetak Laporan Resmi</span>
            </button>
          </div>
        </div>

        <!-- Alur Verifikasi Laporan -->
        <div class="bg-light-surface-container-lowest border border-light-outline-variant/60 border-l-4 rounded-md p-4 md:p-5 no-print" :class="verification.status === 'VERIFIED' ? 'border-l-light-primary' : verification.status === 'SUBMITTED' ? 'border-l-success' : 'border-l-warning'">
          <div class="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div class="space-y-1.5">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-[18px]" :class="verification.status === 'VERIFIED' ? 'text-light-primary' : verification.status === 'SUBMITTED' ? 'text-success' : 'text-warning'" aria-hidden="true">{{ verification.status === 'VERIFIED' ? 'verified' : verification.status === 'SUBMITTED' ? 'send' : 'edit_note' }}</span>
                <h3 class="text-sm font-bold text-light-on-surface">Verifikasi Laporan</h3>
                <span :class="['inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border', verification.status === 'VERIFIED' ? 'bg-light-secondary-container text-light-primary border-light-primary/20' : verification.status === 'SUBMITTED' ? 'bg-success-container text-on-success-container border-success/20' : 'bg-warning-container text-on-warning-container border-warning/20']">
                  {{ verification.status === 'VERIFIED' ? 'Terverifikasi' : verification.status === 'SUBMITTED' ? 'Menunggu Verifikasi' : 'Draft / Belum Diajukan' }}
                </span>
              </div>
              <p class="text-xs text-light-on-surface-variant">
                <template v-if="verification.status === 'VERIFIED'">Disetujui oleh {{ verification.verifiedBy }} pada {{ verification.verifiedAt ? new Date(verification.verifiedAt).toLocaleString('id-ID') : '-' }}.</template>
                <template v-else-if="verification.status === 'SUBMITTED'">Diajukan oleh {{ verification.requestedBy }} pada {{ verification.requestedAt ? new Date(verification.requestedAt).toLocaleString('id-ID') : '-' }}. Menunggu tindakan Kepala Madrasah.</template>
                <template v-else>Data masih dapat diubah oleh Waka Kurikulum. Ajukan laporan jika data sudah siap diperiksa.</template>
              </p>
              <div class="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-light-on-surface-variant">
                <span>{{ verificationReadyCount }}/{{ programs.length }} program selesai</span>
                <span>{{ verificationEvidenceCount }}/{{ programs.length }} bukti fisik terisi</span>
                <span>Status laporan menentukan data bisa diedit atau tidak.</span>
              </div>
            </div>

            <div v-if="canActOnVerification && verification.status !== 'DRAFT'" class="flex flex-col sm:flex-row gap-2 w-full md:w-auto md:min-w-[420px]">
              <input v-model="verifyNote" type="text" placeholder="Catatan verifikasi (opsional)" class="flex-1 px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
              <div class="flex gap-2">
                <button v-if="verification.status === 'SUBMITTED'" type="button" :disabled="verifySaving" @click="saveVerification('VERIFY')" class="px-3 py-2 text-sm font-semibold text-light-on-primary bg-light-primary rounded hover:bg-light-primary-container disabled:opacity-60">Verifikasi</button>
                <button v-if="verification.status === 'SUBMITTED'" type="button" :disabled="verifySaving" @click="saveVerification('RETURN')" class="px-3 py-2 text-sm font-medium text-on-warning-container bg-warning-container border border-warning/20 rounded hover:opacity-90 disabled:opacity-60">Kembalikan</button>
                <button v-else type="button" :disabled="verifySaving" @click="saveVerification('UNVERIFY')" class="px-3 py-2 text-sm font-medium text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant rounded hover:bg-light-surface-container-low disabled:opacity-60">Batalkan Verifikasi</button>
              </div>
            </div>

            <div v-else-if="canEdit" class="flex flex-col sm:flex-row gap-2 w-full md:w-auto md:min-w-[420px]">
              <input v-model="verifyNote" type="text" placeholder="Catatan pengajuan (opsional)" :disabled="verification.status === 'SUBMITTED'" class="flex-1 px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary disabled:bg-light-surface-container-low" />
              <div class="flex gap-2">
                <button v-if="verification.status === 'DRAFT'" type="button" :disabled="verifySaving" @click="saveVerification('REQUEST')" class="px-3 py-2 text-sm font-semibold text-light-on-primary bg-light-primary rounded hover:bg-light-primary-container disabled:opacity-60">Ajukan Verifikasi</button>
                <button v-else type="button" :disabled="verifySaving" @click="saveVerification('WITHDRAW')" class="px-3 py-2 text-sm font-medium text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant rounded hover:bg-light-surface-container-low disabled:opacity-60">Batalkan Pengajuan</button>
              </div>
            </div>

            <p v-else class="text-xs text-light-on-surface-variant md:text-right">
              {{ !isActiveYear ? 'Arsip tahun ajaran: data hanya bisa dilihat, dicetak, dan diekspor.' : (verification.status === 'SUBMITTED' ? 'Menunggu verifikasi Kepala Madrasah.' : verification.status === 'VERIFIED' ? 'Laporan sudah terverifikasi.' : 'Belum ada aksi verifikasi untuk peran Anda.') }}
            </p>
          </div>
          <p v-if="verification.note" class="mt-3 text-xs text-light-on-surface-variant"><span class="font-medium">Catatan:</span> {{ verification.note }}</p>
        </div>

        <div v-show="!isPreviewOpen" class="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-md overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse min-w-[1100px]">
              <thead>
                <tr class="bg-light-surface-container-low border-b border-light-outline-variant/60 text-[11px] font-semibold tracking-wide text-light-on-surface-variant uppercase">
                  <th class="py-3 px-4 w-12 text-center">No</th>
                  <th class="py-3 px-4 min-w-[240px]">Komponen Program Kerja</th>
                  <th class="py-3 px-3 w-24 text-right">Ganjil</th>
                  <th class="py-3 px-3 w-24 text-right">Target Genap</th>
                  <th class="py-3 px-3 w-24 text-right">Realisasi Genap</th>
                  <th class="py-3 px-3 w-24 text-right">Delta</th>
                  <th class="py-3 px-4 min-w-[260px]">Fokus Perbaikan Semester Genap</th>
                  <th class="py-3 px-4 w-52">Status Tindak Lanjut</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-light-surface-container-high text-xs">
                <tr v-for="(p, index) in programs" :key="p.id" class="hover:bg-light-surface-container-low/60 transition-colors align-middle">
                  <td class="py-3.5 px-4 text-center font-mono tabular-nums font-semibold text-light-on-surface-variant">{{ index + 1 }}</td>
                  <td class="py-3.5 px-4">
                    <div class="font-semibold text-light-on-surface">{{ p.nama }}</div>
                    <div class="text-[11px] text-light-on-surface-variant mt-0.5">{{ p.status }}</div>
                  </td>
                  <td class="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-light-on-surface-variant">{{ p.realisasiGanjil }}%</td>
                  <td class="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-light-on-surface-variant">{{ p.targetGenap }}%</td>
                  <td class="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-light-primary">{{ p.realisasiGenap }}%</td>
                  <td :class="['py-3.5 px-3 text-right font-mono tabular-nums font-semibold', (p.realisasiGenap - p.realisasiGanjil) >= 0 ? 'text-light-primary' : 'text-warning']">
                    {{ (p.realisasiGenap - p.realisasiGanjil) > 0 ? '+' : '' }}{{ p.realisasiGenap - p.realisasiGanjil }}%
                  </td>
                  <td class="py-3.5 px-4 text-light-on-surface-variant leading-relaxed">{{ p.fokusPerbaikan }}</td>
                  <td class="py-3.5 px-4">
                    <select :value="p.statusTindakLanjut" :disabled="!canEdit || !dataEditable" @change="onTindakLanjutChange(p, $event)" :aria-label="`Status tindak lanjut untuk ${p.nama}`" class="w-full px-2.5 py-1.5 text-xs font-medium text-light-on-surface bg-light-surface-container-lowest border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary disabled:bg-light-surface-container-low disabled:text-light-on-surface-variant">
                      <option value="Belum Ditindaklanjuti">Belum Ditindaklanjuti</option>
                      <option value="Sedang Berjalan">Sedang Berjalan</option>
                      <option value="Terlaksana Optimal">Terlaksana Optimal</option>
                    </select>
                  </td>
                </tr>
              </tbody>
              <tfoot class="bg-light-surface-container-low border-t border-light-outline-variant/60 text-xs font-semibold">
                <tr>
                  <td class="py-3.5 px-4"></td>
                  <td class="py-3.5 px-4 text-light-on-surface">Rata-rata Kinerja Keseluruhan ({{ stats.total }} Program)</td>
                  <td class="py-3.5 px-3 text-right font-mono tabular-nums text-light-on-surface">{{ stats.avgGanjil.toFixed(1) }}%</td>
                  <td class="py-3.5 px-3 text-right font-mono tabular-nums text-light-on-surface">{{ stats.avgTargetGenap.toFixed(1) }}%</td>
                  <td class="py-3.5 px-3 text-right font-mono tabular-nums text-light-primary">{{ stats.avgGenap.toFixed(1) }}%</td>
                  <td class="py-3.5 px-3 text-right font-mono tabular-nums text-light-on-surface">{{ stats.deltaVsGanjil > 0 ? '+' : '' }}{{ stats.deltaVsGanjil.toFixed(1) }}%</td>
                  <td class="py-3.5 px-4 text-light-on-surface-variant font-normal" colspan="2">{{ programs.filter(p => p.statusTindakLanjut === 'Terlaksana Optimal').length }} dari {{ stats.total }} fokus perbaikan terlaksana optimal</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <!-- On-screen print preview (same content as print) -->
        <div v-show="isPreviewOpen" class="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-md p-6 md:p-8 overflow-x-auto">
          <div class="min-w-[980px] text-light-on-surface space-y-4">
            <div class="border-b-2 border-light-on-surface pb-3 text-center space-y-0.5">
              <p class="text-xs font-semibold tracking-wide text-light-on-surface-variant">YAYASAN PENDIDIKAN ISLAM AL IKHLAS</p>
              <h2 class="text-lg font-bold tracking-tight text-light-on-surface uppercase">{{ INSTITUTION.namaMadrasah }}</h2>
              <p class="text-xs font-semibold text-light-on-surface">LAPORAN KONTROL, EVALUASI, DAN ANALISIS KINERJA PROGRAM KERJA BIDANG KURIKULUM</p>
              <p class="text-[11px] text-light-on-surface-variant">{{ INSTITUTION.periode }} · Dasar Regulasi: {{ INSTITUTION.regulasi }}</p>
            </div>

            <div class="grid grid-cols-4 gap-3 border border-light-outline-variant rounded p-3 bg-light-surface-container-low text-xs">
              <div><div class="text-[10px] text-light-on-surface-variant">Total Program Kerja</div><div class="font-bold font-mono tabular-nums text-sm">{{ stats.total }} Program</div></div>
              <div><div class="text-[10px] text-light-on-surface-variant">Rata-rata Sem. Ganjil</div><div class="font-bold font-mono tabular-nums text-sm">{{ stats.avgGanjil.toFixed(1) }}%</div></div>
              <div><div class="text-[10px] text-light-on-surface-variant">Rata-rata Sem. Genap</div><div class="font-bold font-mono tabular-nums text-sm">{{ stats.avgGenap.toFixed(1) }}% (Delta {{ stats.deltaVsGanjil > 0 ? '+' : '' }}{{ stats.deltaVsGanjil.toFixed(1) }}%)</div></div>
              <div><div class="text-[10px] text-light-on-surface-variant">Status Selesai / Proses / Rencana</div><div class="font-bold font-mono tabular-nums text-sm">{{ stats.selesai }} / {{ stats.proses }} / {{ stats.rencana }}</div></div>
            </div>
            <div class="text-[11px] border border-light-outline-variant rounded px-3 py-2" :class="verification.isVerified ? 'bg-light-secondary-container text-light-primary' : 'bg-warning-container text-on-warning-container'">
              <span class="font-semibold">Status Verifikasi:</span>
              <span v-if="verification.isVerified">Terverifikasi oleh {{ verification.verifiedBy }}<span v-if="verification.verifiedAt"> ({{ new Date(verification.verifiedAt).toLocaleString('id-ID') }})</span>.</span>
              <span v-else>{{ verification.status === 'SUBMITTED' ? 'Menunggu verifikasi Kepala Madrasah.' : 'Belum diajukan untuk verifikasi.' }}</span>
              <span v-if="verification.note"> Catatan: {{ verification.note }}</span>
            </div>

            <table class="w-full text-left border-collapse border border-light-outline-variant text-[11px]">
              <thead>
                <tr class="bg-light-surface-container border-b border-light-outline-variant font-bold text-light-on-surface">
                  <th class="py-2 px-2 w-8 text-center border-r border-light-outline-variant">No</th>
                  <th class="py-2 px-2 border-r border-light-outline-variant">Komponen Program, PJ &amp; Waktu</th>
                  <th class="py-2 px-2 text-right border-r border-light-outline-variant">Ganjil</th>
                  <th class="py-2 px-2 text-right border-r border-light-outline-variant">Target</th>
                  <th class="py-2 px-2 text-right border-r border-light-outline-variant">Genap</th>
                  <th class="py-2 px-2 text-right border-r border-light-outline-variant">Selisih</th>
                  <th class="py-2 px-2 text-right border-r border-light-outline-variant">Delta</th>
                  <th class="py-2 px-2 border-r border-light-outline-variant">Status</th>
                  <th class="py-2 px-2 border-r border-light-outline-variant">Fokus Perbaikan &amp; Tindak Lanjut</th>
                  <th class="py-2 px-2">Bukti Fisik</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in reportRows" :key="r.id" class="border-b border-light-outline-variant align-top">
                  <td class="py-2 px-2 text-center font-mono tabular-nums border-r border-light-outline-variant">{{ r.no }}</td>
                  <td class="py-2 px-2 border-r border-light-outline-variant">
                    <div class="font-semibold text-light-on-surface">{{ r.nama }}</div>
                    <div class="text-[10px] text-light-on-surface-variant mt-0.5">{{ r.pj }} · ({{ r.waktu }})</div>
                  </td>
                  <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ r.realisasiGanjil }}%</td>
                  <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ r.targetGenap }}%</td>
                  <td class="py-2 px-2 text-right font-mono tabular-nums font-semibold border-r border-light-outline-variant">{{ r.realisasiGenap }}%</td>
                  <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ r.selisih > 0 ? '+' : '' }}{{ r.selisih }}%</td>
                  <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ r.delta > 0 ? '+' : '' }}{{ r.delta }}%</td>
                  <td class="py-2 px-2 border-r border-light-outline-variant">{{ r.status }}</td>
                  <td class="py-2 px-2 border-r border-light-outline-variant">
                    <div>{{ r.fokusPerbaikan }}</div>
                    <div class="text-[10px] text-light-on-surface-variant mt-0.5">Tindak Lanjut: <strong>{{ r.statusTindakLanjut }}</strong></div>
                  </td>
                  <td class="py-2 px-2">{{ r.buktiFisik }}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr class="bg-light-surface-container font-bold border-t border-light-outline">
                  <td class="py-2 px-2 border-r border-light-outline-variant"></td>
                  <td class="py-2 px-2 border-r border-light-outline-variant">Rata-rata Keseluruhan</td>
                  <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ stats.avgGanjil.toFixed(1) }}%</td>
                  <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ stats.avgTargetGenap.toFixed(1) }}%</td>
                  <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ stats.avgGenap.toFixed(1) }}%</td>
                  <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ (stats.avgGenap - stats.avgTargetGenap).toFixed(1) }}%</td>
                  <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ stats.deltaVsGanjil > 0 ? '+' : '' }}{{ stats.deltaVsGanjil.toFixed(1) }}%</td>
                  <td class="py-2 px-2" colspan="3"></td>
                </tr>
              </tfoot>
            </table>

            <div class="grid grid-cols-2 gap-8 pt-6 text-xs break-inside-avoid">
              <div class="pl-8 space-y-16">
                <div><p>Mengetahui,</p><p class="font-semibold">Kepala Madrasah Aliyah Al Ikhlas</p></div>
                <div>
                  <p class="font-bold underline">{{ INSTITUTION.kepalaMadrasah }}</p>
                  <p v-if="INSTITUTION.nipKepalaMadrasah" class="text-[10px] text-light-on-surface-variant mt-0.5">NIP/NUPTK: {{ INSTITUTION.nipKepalaMadrasah }}</p>
                </div>
              </div>
              <div class="pl-20 space-y-16">
                <div><p>Karawang, Juni {{ yearEnd }}</p><p class="font-semibold">Wakasek Bidang Kurikulum</p></div>
                <div>
                  <p class="font-bold underline">{{ INSTITUTION.wakasekKurikulum }}</p>
                  <p v-if="INSTITUTION.nipWakasekKurikulum" class="text-[10px] text-light-on-surface-variant mt-0.5">NIP/NUPTK: {{ INSTITUTION.nipWakasekKurikulum }}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- TAB ADMIN: PENGATURAN AKUN -->
      <section v-if="!loading && currentTab === 'admin' && isAdmin" class="space-y-4 no-print">
        <div>
          <h2 class="text-lg font-bold text-light-on-surface">Pengaturan</h2>
          <p class="text-sm text-light-on-surface-variant mt-0.5">Kelola identitas madrasah, pejabat, tahun ajaran, dan akun pengguna.</p>
        </div>

        <div class="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-md p-5">
          <div class="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-4">
            <div>
              <h3 class="text-sm font-bold text-light-on-surface">Tahun Ajaran</h3>
              <p class="text-xs text-light-on-surface-variant mt-0.5">Membuat tahun ajaran baru akan menyalin pengaturan madrasah, membuat template 7 program kerja, dan langsung menjadikannya tahun aktif. Data tahun sebelumnya tetap tersimpan sebagai arsip.</p>
            </div>
            <div class="flex items-center gap-2 w-full md:w-auto">
              <input v-model="newYearInput" type="text" placeholder="Contoh: 2027/2028" class="flex-1 md:w-44 px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
              <button type="button" @click="createNewYear" class="px-3 py-2 text-sm font-semibold text-light-on-primary bg-light-primary rounded hover:bg-light-primary-container whitespace-nowrap">Buat & Aktifkan</button>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse min-w-[560px]">
              <thead>
                <tr class="bg-light-surface-container-low border-b border-light-outline-variant/60 text-[11px] font-semibold tracking-wide text-light-on-surface-variant uppercase">
                  <th class="py-2.5 px-3">Tahun Ajaran</th>
                  <th class="py-2.5 px-3">Status</th>
                  <th class="py-2.5 px-3">Verifikasi</th>
                  <th class="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-light-surface-container-high text-xs">
                <tr v-for="y in years" :key="y.id" class="hover:bg-light-surface-container-low/60">
                  <td class="py-2.5 px-3">
                    <div class="font-medium text-light-on-surface">{{ y.tahunAjaran }}</div>
                    <div class="text-[11px] text-light-on-surface-variant">{{ y.label }}</div>
                  </td>
                  <td class="py-2.5 px-3">
                    <span :class="['inline-flex px-2 py-0.5 text-[11px] font-semibold rounded border', y.isActive ? 'bg-light-secondary-container text-light-primary border-light-primary/20' : 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant/60']">{{ y.isActive ? 'Aktif' : 'Arsip' }}</span>
                  </td>
                  <td class="py-2.5 px-3 text-light-on-surface-variant">{{ y.verificationStatus === 'VERIFIED' ? 'Terverifikasi' : y.verificationStatus === 'SUBMITTED' ? 'Menunggu Verifikasi' : 'Draft' }}</td>
                  <td class="py-2.5 px-3 text-right">
                    <div class="inline-flex items-center gap-2">
                      <button type="button" @click="switchYear(y.id)" class="px-2.5 py-1.5 text-[11px] font-semibold text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant rounded-md hover:bg-light-surface-container-low">Lihat</button>
                      <button v-if="!y.isActive" type="button" @click="activateYear(y)" class="px-2.5 py-1.5 text-[11px] font-semibold text-light-primary bg-light-secondary-container border border-light-primary/20 rounded-md hover:bg-light-secondary-container">Aktifkan</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-md p-5">
          <h3 class="text-sm font-bold text-light-on-surface mb-1">Pengaturan Madrasah & Pejabat</h3>
          <p class="text-xs text-light-on-surface-variant mb-4">Nama ini akan tampil di header dan laporan resmi (tanda tangan) untuk tahun ajaran yang dipilih. <span v-if="!isActiveYear" class="font-medium text-warning">Arsip tidak dapat diubah.</span></p>
          <form class="grid grid-cols-1 md:grid-cols-2 gap-4" @submit.prevent="saveSettings">
            <div class="space-y-1 md:col-span-2">
              <label class="text-xs font-semibold text-light-on-surface-variant">Nama Madrasah</label>
              <input v-model="settingsForm.namaMadrasah" type="text" required class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1 md:col-span-2">
              <label class="text-xs font-semibold text-light-on-surface-variant">Periode</label>
              <input v-model="settingsForm.periode" type="text" class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1">
              <label class="text-xs font-semibold text-light-on-surface-variant">Nama Kepala Madrasah</label>
              <input v-model="settingsForm.kepalaMadrasah" type="text" required class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1">
              <label class="text-xs font-semibold text-light-on-surface-variant">NIP/NUPTK Kepala Madrasah</label>
              <input v-model="settingsForm.nipKepalaMadrasah" type="text" class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" placeholder="Opsional" />
            </div>
            <div class="space-y-1">
              <label class="text-xs font-semibold text-light-on-surface-variant">Nama Wakasek Kurikulum</label>
              <input v-model="settingsForm.wakasekKurikulum" type="text" required class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1">
              <label class="text-xs font-semibold text-light-on-surface-variant">NIP/NUPTK Wakasek Kurikulum</label>
              <input v-model="settingsForm.nipWakasekKurikulum" type="text" class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" placeholder="Opsional" />
            </div>
            <div class="space-y-1 md:col-span-2">
              <label class="text-xs font-semibold text-light-on-surface-variant">Dasar Regulasi</label>
              <input v-model="settingsForm.regulasi" type="text" class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="md:col-span-2">
              <button type="submit" :disabled="savingSettings || !isActiveYear" class="px-4 py-2 text-sm font-semibold text-light-on-primary bg-light-primary rounded hover:bg-light-primary disabled:opacity-60">{{ savingSettings ? 'Menyimpan...' : (isActiveYear ? 'Simpan Pengaturan' : 'Arsip (tidak dapat diubah)') }}</button>
            </div>
          </form>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div class="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-md p-5">
            <h3 class="text-sm font-bold text-light-on-surface mb-4">{{ userFormMode === 'create' ? 'Tambah Akun' : 'Edit Akun' }}</h3>
            <form class="space-y-3" @submit.prevent="saveUser">
              <div class="space-y-1">
                <label class="text-xs font-semibold text-light-on-surface-variant">Nama</label>
                <input v-model="userForm.name" type="text" required class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
              </div>
              <div class="space-y-1">
                <label class="text-xs font-semibold text-light-on-surface-variant">Username</label>
                <input v-model="userForm.username" type="text" required class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
              </div>
              <div class="space-y-1">
                <label class="text-xs font-semibold text-light-on-surface-variant">Password <span class="font-normal text-light-on-surface-variant">{{ userFormMode === 'edit' ? '(kosongkan jika tidak diubah)' : '' }}</span></label>
                <input v-model="userForm.password" type="password" :required="userFormMode === 'create'" class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
              </div>
              <div class="space-y-1">
                <label class="text-xs font-semibold text-light-on-surface-variant">Role</label>
                <select v-model="userForm.role" class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary">
                  <option value="ADMIN">Admin</option>
                  <option value="KURIKULUM">Waka Kurikulum</option>
                  <option value="KEPALA_MADRASAH">Kepala Madrasah</option>
                </select>
              </div>
              <label class="inline-flex items-center gap-2 text-sm text-light-on-surface-variant">
                <input v-model="userForm.active" type="checkbox" class="w-4 h-4 rounded border-light-outline-variant text-light-primary focus:ring-light-primary" />
                <span>Aktif</span>
              </label>
              <div class="flex items-center gap-2 pt-2">
                <button type="submit" :disabled="userSaving" class="px-4 py-2 text-sm font-semibold text-light-on-primary bg-light-primary rounded hover:bg-light-primary disabled:opacity-60">{{ userSaving ? 'Menyimpan...' : 'Simpan' }}</button>
                <button v-if="userFormMode === 'edit'" type="button" @click="resetUserForm" class="px-4 py-2 text-sm font-medium text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant rounded hover:bg-light-surface-container-low">Batal</button>
              </div>
            </form>
          </div>

          <div class="lg:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-md overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr class="bg-light-surface-container-low border-b border-light-outline-variant/60 text-[11px] font-semibold tracking-wide text-light-on-surface-variant uppercase">
                    <th class="py-3 px-4">Nama</th>
                    <th class="py-3 px-4">Username</th>
                    <th class="py-3 px-4">Role</th>
                    <th class="py-3 px-4">Status</th>
                    <th class="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-light-surface-container-high text-xs">
                  <tr v-for="u in users" :key="u.id" class="hover:bg-light-surface-container-low/60">
                    <td class="py-3 px-4 font-medium text-light-on-surface">{{ u.name }}</td>
                    <td class="py-3 px-4 font-mono text-light-on-surface-variant">{{ u.username }}</td>
                    <td class="py-3 px-4 text-light-on-surface-variant">{{ roleLabel(u.role) }}</td>
                    <td class="py-3 px-4">
                      <span :class="['inline-flex px-2 py-0.5 text-[11px] font-semibold rounded border', u.active ? 'bg-light-secondary-container text-light-primary border-light-primary/20' : 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant/60']">{{ u.active ? 'Aktif' : 'Nonaktif' }}</span>
                    </td>
                    <td class="py-3 px-4 text-right">
                      <div class="inline-flex items-center gap-2">
                        <button type="button" @click="editUser(u)" class="px-2.5 py-1.5 text-[11px] font-semibold text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant rounded-md hover:bg-light-surface-container-low">Edit</button>
                        <button type="button" @click="confirmDeleteUser(u)" class="px-2.5 py-1.5 text-[11px] font-semibold text-light-error bg-light-error-container/30 border border-light-error/20 rounded-md hover:bg-light-error-container/50">Hapus</button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="text-[11px] text-light-on-surface-variant">
          <p><span class="font-semibold">Hak akses:</span> Admin = kelola pengaturan/akun. Waka Kurikulum = isi & kelola data program. Kepala Madrasah = lihat hasil & verifikasi laporan.</p>
        </div>
      </section>
    </main>
    <!-- Print-only official report -->
    <div id="print-official-container" class="hidden print-only p-2">
      <div class="text-light-on-surface space-y-4">
        <div class="border-b-2 border-light-on-surface pb-3 text-center space-y-0.5">
          <p class="text-xs font-semibold tracking-wide text-light-on-surface-variant">YAYASAN PENDIDIKAN ISLAM AL IKHLAS</p>
          <h2 class="text-lg font-bold tracking-tight text-light-on-surface uppercase">{{ INSTITUTION.namaMadrasah }}</h2>
          <p class="text-xs font-semibold text-light-on-surface">LAPORAN KONTROL, EVALUASI, DAN ANALISIS KINERJA PROGRAM KERJA BIDANG KURIKULUM</p>
          <p class="text-[11px] text-light-on-surface-variant">{{ INSTITUTION.periode }} · Dasar Regulasi: {{ INSTITUTION.regulasi }}</p>
        </div>
        <div class="grid grid-cols-4 gap-3 border border-light-outline-variant rounded p-3 bg-light-surface-container-low text-xs">
          <div><div class="text-[10px] text-light-on-surface-variant">Total Program Kerja</div><div class="font-bold font-mono tabular-nums text-sm">{{ stats.total }} Program</div></div>
          <div><div class="text-[10px] text-light-on-surface-variant">Rata-rata Sem. Ganjil</div><div class="font-bold font-mono tabular-nums text-sm">{{ stats.avgGanjil.toFixed(1) }}%</div></div>
          <div><div class="text-[10px] text-light-on-surface-variant">Rata-rata Sem. Genap</div><div class="font-bold font-mono tabular-nums text-sm">{{ stats.avgGenap.toFixed(1) }}% (Delta {{ stats.deltaVsGanjil > 0 ? '+' : '' }}{{ stats.deltaVsGanjil.toFixed(1) }}%)</div></div>
          <div><div class="text-[10px] text-light-on-surface-variant">Status Selesai / Proses / Rencana</div><div class="font-bold font-mono tabular-nums text-sm">{{ stats.selesai }} / {{ stats.proses }} / {{ stats.rencana }}</div></div>
        </div>
        <div class="text-[11px] border border-light-outline-variant rounded px-3 py-2" :class="verification.isVerified ? 'bg-light-secondary-container text-light-primary' : 'bg-warning-container text-on-warning-container'">
          <span class="font-semibold">Status Verifikasi:</span>
          <span v-if="verification.isVerified">Terverifikasi oleh {{ verification.verifiedBy }}<span v-if="verification.verifiedAt"> ({{ new Date(verification.verifiedAt).toLocaleString('id-ID') }})</span>.</span>
          <span v-else>{{ verification.status === 'SUBMITTED' ? 'Menunggu verifikasi Kepala Madrasah.' : 'Belum diajukan untuk verifikasi.' }}</span>
          <span v-if="verification.note"> Catatan: {{ verification.note }}</span>
        </div>
        <table class="w-full text-left border-collapse border border-light-outline-variant text-[11px]">
          <thead>
            <tr class="bg-light-surface-container border-b border-light-outline-variant font-bold text-light-on-surface">
              <th class="py-2 px-2 w-8 text-center border-r border-light-outline-variant">No</th>
              <th class="py-2 px-2 border-r border-light-outline-variant">Komponen Program, PJ &amp; Waktu</th>
              <th class="py-2 px-2 text-right border-r border-light-outline-variant">Ganjil</th>
              <th class="py-2 px-2 text-right border-r border-light-outline-variant">Target</th>
              <th class="py-2 px-2 text-right border-r border-light-outline-variant">Genap</th>
              <th class="py-2 px-2 text-right border-r border-light-outline-variant">Selisih</th>
              <th class="py-2 px-2 text-right border-r border-light-outline-variant">Delta</th>
              <th class="py-2 px-2 border-r border-light-outline-variant">Status</th>
              <th class="py-2 px-2 border-r border-light-outline-variant">Fokus Perbaikan &amp; Tindak Lanjut</th>
              <th class="py-2 px-2">Bukti Fisik</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in reportRows" :key="r.id" class="border-b border-light-outline-variant align-top">
              <td class="py-2 px-2 text-center font-mono tabular-nums border-r border-light-outline-variant">{{ r.no }}</td>
              <td class="py-2 px-2 border-r border-light-outline-variant">
                <div class="font-semibold text-light-on-surface">{{ r.nama }}</div>
                <div class="text-[10px] text-light-on-surface-variant mt-0.5">{{ r.pj }} · ({{ r.waktu }})</div>
              </td>
              <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ r.realisasiGanjil }}%</td>
              <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ r.targetGenap }}%</td>
              <td class="py-2 px-2 text-right font-mono tabular-nums font-semibold border-r border-light-outline-variant">{{ r.realisasiGenap }}%</td>
              <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ r.selisih > 0 ? '+' : '' }}{{ r.selisih }}%</td>
              <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ r.delta > 0 ? '+' : '' }}{{ r.delta }}%</td>
              <td class="py-2 px-2 border-r border-light-outline-variant">{{ r.status }}</td>
              <td class="py-2 px-2 border-r border-light-outline-variant">
                <div>{{ r.fokusPerbaikan }}</div>
                <div class="text-[10px] text-light-on-surface-variant mt-0.5">Tindak Lanjut: <strong>{{ r.statusTindakLanjut }}</strong></div>
              </td>
              <td class="py-2 px-2">{{ r.buktiFisik }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="bg-light-surface-container font-bold border-t border-light-outline">
              <td class="py-2 px-2 border-r border-light-outline-variant"></td>
              <td class="py-2 px-2 border-r border-light-outline-variant">Rata-rata Keseluruhan</td>
              <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ stats.avgGanjil.toFixed(1) }}%</td>
              <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ stats.avgTargetGenap.toFixed(1) }}%</td>
              <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ stats.avgGenap.toFixed(1) }}%</td>
              <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ (stats.avgGenap - stats.avgTargetGenap).toFixed(1) }}%</td>
              <td class="py-2 px-2 text-right font-mono tabular-nums border-r border-light-outline-variant">{{ stats.deltaVsGanjil > 0 ? '+' : '' }}{{ stats.deltaVsGanjil.toFixed(1) }}%</td>
              <td class="py-2 px-2" colspan="3"></td>
            </tr>
          </tfoot>
        </table>
        <div class="grid grid-cols-2 gap-8 pt-6 text-xs break-inside-avoid">
          <div class="pl-8 space-y-16">
            <div><p>Mengetahui,</p><p class="font-semibold">Kepala Madrasah Aliyah Al Ikhlas</p></div>
            <div>
              <p class="font-bold underline">{{ INSTITUTION.kepalaMadrasah }}</p>
              <p v-if="INSTITUTION.nipKepalaMadrasah" class="text-[10px] text-light-on-surface-variant mt-0.5">NIP/NUPTK: {{ INSTITUTION.nipKepalaMadrasah }}</p>
            </div>
          </div>
          <div class="pl-20 space-y-16">
            <div><p>Karawang, Juni {{ yearEnd }}</p><p class="font-semibold">Wakasek Bidang Kurikulum</p></div>
            <div>
              <p class="font-bold underline">{{ INSTITUTION.wakasekKurikulum }}</p>
              <p v-if="INSTITUTION.nipWakasekKurikulum" class="text-[10px] text-light-on-surface-variant mt-0.5">NIP/NUPTK: {{ INSTITUTION.nipWakasekKurikulum }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
    </div>
    <!-- Modal: Update Progres -->
    <div v-if="showUpdateModal" class="fixed inset-0 z-50 items-center justify-center p-4 bg-light-on-surface/50 backdrop-blur-[1px] flex">
      <div class="bg-light-surface-container-lowest rounded-md shadow-xl border border-light-outline-variant/60 w-full max-w-lg overflow-hidden" @click.stop>
        <div class="px-6 py-4 border-b border-light-outline-variant/60 flex items-start justify-between gap-4 bg-light-surface-container-low/60">
          <div>
            <h3 class="text-base font-bold text-light-on-surface">Update Progres Program</h3>
            <p class="text-xs text-light-on-surface-variant mt-0.5">{{ editProgram?.nama }}</p>
          </div>
          <button type="button" @click="closeUpdateModal" class="p-1.5 text-light-outline hover:text-light-on-surface-variant hover:bg-light-surface-container rounded-md transition-colors" aria-label="Tutup">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <form class="p-6 space-y-5" @submit.prevent="saveProgressUpdate">
          <div class="space-y-2">
            <div class="flex items-center justify-between gap-4">
              <label for="edit-realisasi-range" class="text-sm font-semibold text-light-on-surface">Realisasi Semester Genap</label>
              <div class="flex items-center gap-1.5">
                <input id="edit-realisasi-num" :value="editRealisasi" @input="onRealisasiInput($event)" type="number" min="0" max="100" class="w-20 px-2 py-1.5 text-sm font-mono tabular-nums text-right border border-light-outline-variant rounded-md focus:outline-none focus:ring-2 focus:ring-light-primary" />
                <span class="text-sm font-medium text-light-on-surface-variant">%</span>
              </div>
            </div>
            <input id="edit-realisasi-range" :value="editRealisasi" @input="onRealisasiInput($event)" type="range" min="0" max="100" class="w-full" />
            <div class="flex items-center justify-between text-[11px] text-light-on-surface-variant">
              <span>0%</span>
              <span :class="['text-xs font-mono tabular-nums font-semibold', editSelisih >= 0 ? 'text-light-primary' : (editSelisih <= -50 ? 'text-light-error' : 'text-warning')]">Selisih: {{ editSelisih > 0 ? '+' : '' }}{{ editSelisih }}%</span>
              <span>100%</span>
            </div>
          </div>

          <div class="space-y-1.5">
            <label for="edit-status" class="text-sm font-semibold text-light-on-surface">Status Pelaksanaan</label>
            <select id="edit-status" v-model="editStatus" class="w-full px-3 py-2 text-sm text-light-on-surface bg-light-surface-container-lowest border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary">
              <option value="Direncanakan">Direncanakan</option>
              <option value="Dalam Proses">Dalam Proses</option>
              <option value="Selesai">Selesai</option>
            </select>
            <p class="text-[11px] text-light-on-surface-variant">Status akan menyesuaikan otomatis saat realisasi diubah (bisa diubah manual).</p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="space-y-1.5">
              <label for="edit-bukti-fisik" class="text-sm font-semibold text-light-on-surface">Nama Bukti Fisik</label>
              <input id="edit-bukti-fisik" v-model="editBuktiFisik" type="text" placeholder="Contoh: SK Pembagian Tugas" class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1.5">
              <label for="edit-link-bukti" class="text-sm font-semibold text-light-on-surface">Tautan Dokumen (URL)</label>
              <input id="edit-link-bukti" v-model="editLinkBukti" type="url" placeholder="https://drive.google.com/..." class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary placeholder:text-light-outline" />
            </div>
          </div>

          <div class="space-y-1.5">
            <label for="edit-catatan" class="text-sm font-semibold text-light-on-surface">Catatan Evaluasi <span class="font-normal text-light-on-surface-variant">(opsional)</span></label>
            <textarea id="edit-catatan" v-model="editCatatan" rows="2" placeholder="Catatan singkat kendala / tindak lanjut..." class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary placeholder:text-light-outline resize-y"></textarea>
          </div>

          <div class="flex items-center justify-end gap-3 pt-2 border-t border-light-surface-container-high">
            <button type="button" @click="closeUpdateModal" class="px-4 py-2 text-sm font-medium text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant rounded hover:bg-light-surface-container-low transition-colors">Batal</button>
            <button type="submit" class="px-4 py-2 text-sm font-semibold text-light-on-primary bg-light-primary rounded hover:bg-light-primary-container transition-colors">Simpan Perubahan</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal: Tambah Program -->
    <div v-if="showAddModal" class="fixed inset-0 z-50 items-center justify-center p-4 bg-light-on-surface/50 backdrop-blur-[1px] flex">
      <div class="bg-light-surface-container-lowest rounded-md shadow-xl border border-light-outline-variant/60 w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col" @click.stop>
        <div class="px-6 py-4 border-b border-light-outline-variant/60 flex items-start justify-between gap-4 bg-light-surface-container-low/60 shrink-0">
          <div>
            <h3 class="text-base font-bold text-light-on-surface">Tambah Program Kerja Baru</h3>
            <p class="text-xs text-light-on-surface-variant mt-0.5">Tambahkan komponen program kurikulum tambahan ke dalam matriks evaluasi.</p>
          </div>
          <button type="button" @click="closeAddModal" class="p-1.5 text-light-outline hover:text-light-on-surface-variant hover:bg-light-surface-container rounded-md transition-colors" aria-label="Tutup">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <form class="p-6 space-y-4 overflow-y-auto" @submit.prevent="saveNewProgram">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="space-y-1.5 md:col-span-2">
              <label class="text-sm font-semibold text-light-on-surface">Nama Komponen Program <span class="text-light-error">*</span></label>
              <input v-model="addNama" type="text" required placeholder="Contoh: Pendampingan Kelas XII Menjelang Ujian" class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1.5 md:col-span-2">
              <label class="text-sm font-semibold text-light-on-surface">Uraian Kegiatan <span class="text-light-error">*</span></label>
              <textarea v-model="addKegiatan" rows="2" required placeholder="Jelaskan kegiatan utama secara ringkas..." class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary resize-y"></textarea>
            </div>
            <div class="space-y-1.5 md:col-span-2">
              <label class="text-sm font-semibold text-light-on-surface">Target / Output Luaran <span class="text-light-error">*</span></label>
              <input v-model="addLuaran" type="text" required placeholder="Contoh: 100% siswa kelas XII mengikuti bimbingan terjadwal" class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1.5">
              <label class="text-sm font-semibold text-light-on-surface">Penanggung Jawab <span class="text-light-error">*</span></label>
              <input v-model="addPj" type="text" required placeholder="Contoh: Wakasek Kurikulum" class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1.5">
              <label class="text-sm font-semibold text-light-on-surface">Bukti Fisik <span class="text-light-error">*</span></label>
              <input v-model="addBukti" type="text" required placeholder="Contoh: Daftar Hadir & Laporan" class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1.5 md:col-span-2">
              <label class="text-sm font-semibold text-light-on-surface">Fokus Perbaikan Semester Genap <span class="text-light-error">*</span></label>
              <input v-model="addFokus" type="text" required placeholder="Contoh: Penjadwalan lebih disiplin dan terdokumentasi" class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1.5">
              <label class="text-sm font-semibold text-light-on-surface">Realisasi Ganjil (%)</label>
              <input v-model.number="addGanjil" type="number" min="0" max="100" class="w-full px-3 py-2 text-sm font-mono tabular-nums border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1.5">
              <label class="text-sm font-semibold text-light-on-surface">Target Genap (%)</label>
              <input v-model.number="addTarget" type="number" min="1" max="100" class="w-full px-3 py-2 text-sm font-mono tabular-nums border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1.5">
              <label class="text-sm font-semibold text-light-on-surface">Realisasi Genap Awal (%)</label>
              <input v-model.number="addGenap" type="number" min="0" max="100" class="w-full px-3 py-2 text-sm font-mono tabular-nums border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-2 md:col-span-2">
              <span class="text-sm font-semibold text-light-on-surface">Bulan Pelaksanaan (Januari – Juni {{ yearEnd }})</span>
              <div class="flex flex-wrap gap-x-5 gap-y-2 pt-1">
                <label v-for="m in MONTHS" :key="m" class="inline-flex items-center gap-2 text-sm text-light-on-surface-variant cursor-pointer">
                  <input type="checkbox" :value="m" v-model="addMonths" class="w-4 h-4 rounded border-light-outline-variant text-light-primary focus:ring-light-primary" />
                  <span>{{ m }}</span>
                </label>
              </div>
            </div>
          </div>
          <div class="flex items-center justify-end gap-3 pt-4 border-t border-light-surface-container-high">
            <button type="button" @click="closeAddModal" class="px-4 py-2 text-sm font-medium text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant rounded hover:bg-light-surface-container-low transition-colors">Batal</button>
            <button type="submit" class="px-4 py-2 text-sm font-semibold text-light-on-primary bg-light-primary rounded hover:bg-light-primary-container transition-colors">Simpan Program</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal: Edit Program -->
    <div v-if="showEditModal" class="fixed inset-0 z-50 items-center justify-center p-4 bg-light-on-surface/50 backdrop-blur-[1px] flex">
      <div class="bg-light-surface-container-lowest rounded-md shadow-xl border border-light-outline-variant/60 w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col" @click.stop>
        <div class="px-6 py-4 border-b border-light-outline-variant/60 flex items-start justify-between gap-4 bg-light-surface-container-low/60 shrink-0">
          <div>
            <h3 class="text-base font-bold text-light-on-surface">Edit Komponen Program</h3>
            <p class="text-xs text-light-on-surface-variant mt-0.5">Perbarui detail program kerja, target, dan baseline semester ganjil.</p>
          </div>
          <button type="button" @click="closeEditModal" class="p-1.5 text-light-outline hover:text-light-on-surface-variant hover:bg-light-surface-container rounded-md transition-colors" aria-label="Tutup">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <form class="p-6 space-y-4 overflow-y-auto" @submit.prevent="saveEditProgram">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="space-y-1.5 md:col-span-2">
              <label class="text-sm font-semibold text-light-on-surface">Nama Komponen Program <span class="text-light-error">*</span></label>
              <input v-model="editNama" type="text" required class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1.5 md:col-span-2">
              <label class="text-sm font-semibold text-light-on-surface">Uraian Kegiatan <span class="text-light-error">*</span></label>
              <textarea v-model="editKegiatan" rows="2" required class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary resize-y"></textarea>
            </div>
            <div class="space-y-1.5 md:col-span-2">
              <label class="text-sm font-semibold text-light-on-surface">Target / Output Luaran <span class="text-light-error">*</span></label>
              <input v-model="editLuaran" type="text" required class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1.5">
              <label class="text-sm font-semibold text-light-on-surface">Penanggung Jawab <span class="text-light-error">*</span></label>
              <input v-model="editPj" type="text" required class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1.5">
              <label class="text-sm font-semibold text-light-on-surface">Bukti Fisik <span class="text-light-error">*</span></label>
              <input v-model="editBukti" type="text" required class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1.5 md:col-span-2">
              <label class="text-sm font-semibold text-light-on-surface">Fokus Perbaikan Semester Genap <span class="text-light-error">*</span></label>
              <input v-model="editFokus" type="text" required class="w-full px-3 py-2 text-sm border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1.5">
              <label class="text-sm font-semibold text-light-on-surface">Realisasi Ganjil (%) <span class="font-normal text-light-on-surface-variant">(baseline)</span></label>
              <input v-model.number="editGanjil" type="number" min="0" max="100" class="w-full px-3 py-2 text-sm font-mono tabular-nums border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
            <div class="space-y-1.5">
              <label class="text-sm font-semibold text-light-on-surface">Target Genap (%)</label>
              <input v-model.number="editTarget" type="number" min="1" max="100" class="w-full px-3 py-2 text-sm font-mono tabular-nums border border-light-outline-variant rounded focus:outline-none focus:ring-2 focus:ring-light-primary" />
            </div>
          </div>
          <div class="flex items-center justify-end gap-3 pt-4 border-t border-light-surface-container-high">
            <button type="button" @click="closeEditModal" class="px-4 py-2 text-sm font-medium text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant rounded hover:bg-light-surface-container-low transition-colors">Batal</button>
            <button type="submit" class="px-4 py-2 text-sm font-semibold text-light-on-primary bg-light-primary rounded hover:bg-light-primary-container transition-colors">Simpan Perubahan</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal: Konfirmasi -->
    <div v-if="showConfirmModal" class="fixed inset-0 z-50 items-center justify-center p-4 bg-light-on-surface/50 backdrop-blur-[1px] flex" @click.self="closeConfirmModal">
      <div class="bg-light-surface-container-lowest rounded-md shadow-xl border border-light-outline-variant/60 w-full max-w-md overflow-hidden" @click.stop>
        <div class="p-6 space-y-3">
          <div class="w-10 h-10 rounded-full bg-warning-container text-warning flex items-center justify-center">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
          </div>
          <h3 class="text-base font-bold text-light-on-surface">{{ confirmTitle }}</h3>
          <p class="text-sm text-light-on-surface-variant leading-relaxed">{{ confirmMessage }}</p>
        </div>
        <div class="px-6 py-4 bg-light-surface-container-low border-t border-light-outline-variant/60 flex items-center justify-end gap-3">
          <button type="button" @click="closeConfirmModal" class="px-4 py-2 text-sm font-medium text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant rounded hover:bg-light-surface-container transition-colors">Batal</button>
          <button type="button" @click="runConfirmAction" class="px-4 py-2 text-sm font-semibold text-light-on-error bg-light-error rounded hover:opacity-90 transition-colors">{{ confirmActionLabel }}</button>
        </div>
      </div>
    </div>

    <!-- Toast -->
    <div v-if="toastVisible" class="fixed bottom-5 right-5 z-[60] items-center gap-2 px-4 py-3 bg-light-inverse-surface text-light-on-primary text-sm font-medium rounded shadow-lg no-print flex">
      <svg class="w-4 h-4 text-light-inverse-primary shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
      <span>{{ toastMessage }}</span>
    </div>
  </div>
</template>
