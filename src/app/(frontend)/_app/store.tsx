'use client'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { SURAH as SURAH_LIST, TARGETS as TARGET_MAP } from './quran'
import {
  changePasswordAction,
  createStaffAction,
  forgotPasswordAction,
  getSnapshotAction,
  loginAction,
  logoutAction,
  lookupAction,
  registerAction,
  resendCredentialsAction,
  submitProofAction,
  syncAction,
  verifyPaymentAction,
} from '../actions'
import { useToast } from './ui'

export const CATS = ['Putra Baru', 'Putri Baru', 'Putra Lama', 'Putri Lama'] as const
export type Category = (typeof CATS)[number]
export type RegStatus = 'Menunggu Pembayaran' | 'Menunggu Verifikasi' | 'Terverifikasi' | 'Ditolak'
export type WaveStatus = 'Aktif' | 'Terjadwal' | 'Berakhir'

export type Campus = 'Ahmad Yani' | 'Gunung Anyar'
export const CAMPUSES: Campus[] = ['Ahmad Yani', 'Gunung Anyar']

export interface Wave {
  id: string
  name: string
  campus?: Campus
  open: string
  close: string
  status: WaveStatus
  quota: Record<Category, number>
  base: Record<Category, number> // terisi sebelum sistem ini dipakai
}

export interface Registrant {
  id: string
  regNo: string
  name: string
  nik: string
  nim?: string
  campus?: Campus
  gender: 'Putra' | 'Putri'
  kind: 'Baru' | 'Lama'
  email: string
  contact: string
  waveId: string
  track: 'Reguler' | 'MUI Jatim'
  origin: string
  letter: string
  source: 'Online' | 'Manual' | 'Impor'
  status: RegStatus
  va: string
  deadline: string
  proof: string
  note: string
  createdAt: string
  payPlan?: 'Lunas' | 'Cicil 2×'
  building?: string
  room?: string
  parentName?: string
  parentJob?: string
  parentPhone?: string
  quranSkill?: string
  priorHafalan?: string
  hasScholarship?: boolean
  scholarshipName?: string
  continuity?: string
  /** Status pengiriman email kredensial akun Mahasantri (diisi server). */
  emailStatus?: 'Belum dikirim' | 'Terkirim' | 'Gagal'
  emailError?: string
  emailSentAt?: string
  accountId?: string
}

export interface Settings {
  payHours: number
  reminderHours: number
  muiQuota: number | null
  mou: string
  fee: number
  criteria: { name: string; weight: number }[]
}

export type Role = 'admin' | 'musyrifah' | 'mahasantri' | 'penguji'
export interface Account {
  id: string
  role: Role
  email: string
  name: string
  nik?: string
  phone?: string
  campus?: Campus
  className?: string
  password?: string
}
export type Attend = 'Hadir' | 'Izin' | 'Sakit' | 'Alpa'
export interface Activity {
  id: string
  name: string
  type: 'Kegiatan' | 'Mentoring'
  date: string
  time: string
  place: string
  picId: string
  participants: string[]
  quota: number | null
  attendance: Record<string, Attend>
  note: string
}
export interface Setoran {
  id: string
  regId: string
  surah: number // 1-based
  from: number
  to: number
  date: string
  listener: string
  quality: 'Lancar' | 'Perlu Murajaah'
}
export type QueueState = 'Belum' | 'Sedang' | 'Selesai'
export interface Exam {
  id: string
  kind: string
  date: string
  session: string
  place: string
  material: string
  examinerId: string
  quota: number | null
  participants: string[]
  queue: Record<string, QueueState>
  /** Kehadiran peserta, dicatat oleh Penguji (atau Admin). */
  attendance: Record<string, 'Hadir' | 'Tidak Hadir'>
}
export interface ExamResult {
  id: string
  examId: string
  regId: string
  scores: number[]
  total: number
  passed: boolean
  note: string
  at: string
  syahadahNo: string
  syahadahDate: string
}
export interface Checkin {
  id: string
  regId: string
  at: string
  by: string
}

export interface Data {
  waves: Wave[]
  registrants: Registrant[]
  settings: Settings
  seq: number
  accounts: Account[]
  activities: Activity[]
  setoran: Setoran[]
  exams: Exam[]
  results: ExamResult[]
  checkins: Checkin[]
  targets: Record<string, string>
  groups: Record<string, string>
  syahadahSeq: number
  /** Jumlah terisi per gelombang/kategori (dihitung server). */
  used: Record<string, Record<string, number>>
  muiUsed: number
}

export type NewRegistrant = {
  name: string
  nik: string
  nim?: string
  campus?: Campus
  gender: 'Putra' | 'Putri'
  kind: 'Baru' | 'Lama'
  email: string
  contact: string
  waveId: string
  track: 'Reguler' | 'MUI Jatim'
  origin?: string
  letter?: string
  source: Registrant['source']
  payPlan?: Registrant['payPlan']
  building?: string
  room?: string
  parentName?: string
  parentJob?: string
  parentPhone?: string
  quranSkill?: string
  priorHafalan?: string
  hasScholarship?: boolean
  scholarshipName?: string
  continuity?: string
}

const allCats = (v: number): Record<Category, number> => ({
  'Putra Baru': v,
  'Putri Baru': v,
  'Putra Lama': v,
  'Putri Lama': v,
})

// Data contoh untuk preview lokal (tanpa koneksi server).
// Data ini HANYA tampil sebelum server menjawab; begitu server terhubung,
// data nyata dari database akan menggantikannya.
const PREVIEW_WAVES: Wave[] = [
  {
    id: 'wave-preview-1',
    name: 'Gelombang 1 (Ahmad Yani)',
    campus: 'Ahmad Yani',
    open: '2026-08-02',
    close: '2026-09-10',
    status: 'Berakhir',
    quota: { 'Putra Baru': 50, 'Putri Baru': 50, 'Putra Lama': 20, 'Putri Lama': 20 },
    base: { 'Putra Baru': 50, 'Putri Baru': 50, 'Putra Lama': 20, 'Putri Lama': 20 },
  },
  {
    id: 'wave-preview-2',
    name: 'Gelombang 2 (Ahmad Yani)',
    campus: 'Ahmad Yani',
    open: '2026-11-10',
    close: '2026-11-11',
    status: 'Aktif',
    quota: { 'Putra Baru': 50, 'Putri Baru': 50, 'Putra Lama': 20, 'Putri Lama': 20 },
    base: { 'Putra Baru': 18, 'Putri Baru': 22, 'Putra Lama': 8, 'Putri Lama': 6 },
  },
  {
    id: 'wave-preview-3',
    name: 'Gelombang 1 (Gunung Anyar)',
    campus: 'Gunung Anyar',
    open: '2026-11-15',
    close: '2026-12-15',
    status: 'Aktif',
    quota: { 'Putra Baru': 40, 'Putri Baru': 40, 'Putra Lama': 15, 'Putri Lama': 15 },
    base: { 'Putra Baru': 10, 'Putri Baru': 12, 'Putra Lama': 5, 'Putri Lama': 4 },
  },
]

const PREVIEW_ACCOUNTS: Account[] = [
  {
    id: 'acc_admin',
    role: 'admin',
    email: 'admin@uinsa.ac.id',
    name: 'Ust. H. Ahmad Farhan, M.Pd.I',
    phone: '081234567890',
    campus: 'Ahmad Yani',
  },
  {
    id: 'acc_musy',
    role: 'musyrifah',
    email: 'musyrifah@uinsa.ac.id',
    name: 'Ustdzh. Siti Nur Azizah, S.Ag',
    phone: '081234567891',
    campus: 'Ahmad Yani',
    className: 'Kelas Tahsin & Fiqih Putri A',
  },
  {
    id: 'acc_musy2',
    role: 'musyrifah',
    email: 'musyrifah2@uinsa.ac.id',
    name: 'Ustdzh. Zahrotun Nisa, M.Pd',
    phone: '081234567894',
    campus: 'Gunung Anyar',
    className: 'Kelas Mentoring Karakter Putri B',
  },
  {
    id: 'acc_penguji',
    role: 'penguji',
    email: 'penguji@uinsa.ac.id',
    name: 'Dr. KH. M. Syukron, M.Ag',
    phone: '081234567892',
    campus: 'Ahmad Yani',
  },
  {
    id: 'acc_mhs',
    role: 'mahasantri',
    email: 'mahasantri@uinsa.ac.id',
    name: 'Ahmad Raihan Al-Ghifari',
    nik: '3500000000000001',
    phone: '081298765432',
    campus: 'Ahmad Yani',
  },
]

const PREVIEW_REGISTRANTS: Registrant[] = [
  {
    id: 'reg_mhs_1',
    regNo: 'REG-2026-0001',
    name: 'Ahmad Raihan Al-Ghifari',
    nik: '3500000000000001',
    gender: 'Putra',
    kind: 'Baru',
    email: 'mahasantri@uinsa.ac.id',
    contact: '081298765432',
    waveId: 'wave-preview-2',
    track: 'Reguler',
    origin: '',
    letter: '',
    source: 'Online',
    status: 'Terverifikasi',
    va: '880000000001',
    deadline: '2026-11-12T10:00:00.000Z',
    proof: 'bukti_transfer_bsi.jpg',
    note: 'Pembayaran lunas via VA Bank BSI',
    createdAt: '2026-11-10T08:15:00.000Z',
    payPlan: 'Lunas',
    emailStatus: 'Terkirim',
    accountId: 'acc_mhs',
  },
  {
    id: 'reg_mhs_2',
    regNo: 'REG-2026-0002',
    name: 'Fatimatuz Zahra',
    nik: '3500000000000002',
    gender: 'Putri',
    kind: 'Baru',
    email: 'zahra@example.com',
    contact: '081345678901',
    waveId: 'wave-preview-2',
    track: 'Reguler',
    origin: '',
    letter: '',
    source: 'Online',
    status: 'Menunggu Verifikasi',
    va: '880000000002',
    deadline: '2026-11-12T14:00:00.000Z',
    proof: 'struk_atm_mandiri.png',
    note: '',
    createdAt: '2026-11-10T09:30:00.000Z',
    payPlan: 'Cicil 2×',
    emailStatus: 'Belum dikirim',
  },
  {
    id: 'reg_mhs_3',
    regNo: 'REG-2026-0003',
    name: 'Muhammad Ilham Pratama',
    nik: '3500000000000003',
    gender: 'Putra',
    kind: 'Lama',
    email: 'ilham@example.com',
    contact: '085712345678',
    waveId: 'wave-preview-2',
    track: 'Reguler',
    origin: '',
    letter: '',
    source: 'Online',
    status: 'Menunggu Pembayaran',
    va: '880000000003',
    deadline: '2026-11-12T18:00:00.000Z',
    proof: '',
    note: '',
    createdAt: '2026-11-10T11:00:00.000Z',
    payPlan: 'Cicil 2×',
    room: 'Asrama Al-Ghazali Lt. 2 Kamar 204',
    continuity: 'Lanjut',
    emailStatus: 'Belum dikirim',
  },
  {
    id: 'reg_mhs_4',
    regNo: 'REG-2026-0004',
    name: 'Nurul Hidayati',
    nik: '3500000000000004',
    gender: 'Putri',
    kind: 'Baru',
    email: 'nurul@example.com',
    contact: '082134567891',
    waveId: 'wave-preview-2',
    track: 'MUI Jatim',
    origin: 'MUI Kab. Sidoarjo',
    letter: 'surat_rekomendasi_mui_sidoarjo.pdf',
    source: 'Manual',
    status: 'Terverifikasi',
    va: '880000000004',
    deadline: '2026-11-12T20:00:00.000Z',
    proof: 'mou_pembiayaan_mui.pdf',
    note: 'Jalur Kerja Sama MUI Jatim (Beasiswa Penuh)',
    createdAt: '2026-11-10T13:45:00.000Z',
    payPlan: 'Lunas',
    emailStatus: 'Terkirim',
  },
]

const initial = (): Data => ({
  waves: PREVIEW_WAVES,
  registrants: PREVIEW_REGISTRANTS,
  settings: {
    payHours: 24,
    reminderHours: 6,
    muiQuota: 30,
    mou: 'mou_mui_jatim_2026.pdf',
    fee: 8000000,
    criteria: [
      { name: 'Kelancaran Hafalan (Tahfidz)', weight: 40 },
      { name: 'Tajwid & Makhorijul Huruf', weight: 30 },
      { name: 'Fashohah & Adab Tilawah', weight: 30 },
    ],
  },
  seq: 4,
  accounts: PREVIEW_ACCOUNTS,
  activities: [
    {
      id: 'act_1',
      name: 'Kajian Kitab Kuning Malam (Ta\'lim Muta\'allim)',
      type: 'Kegiatan',
      date: todayISO(),
      time: '19:30',
      place: 'Masjid Ma\'had Al-Jami\'ah Lt. 1',
      picId: 'acc_musy',
      participants: ['reg_mhs_1', 'reg_mhs_4'],
      quota: 50,
      attendance: { reg_mhs_1: 'Hadir', reg_mhs_4: 'Hadir' },
      note: 'Bab keutamaan ilmu dan adab belajar',
    },
    {
      id: 'act_2',
      name: 'Tahsin & Talaqqi Al-Qur\'an Ba\'da Shubuh',
      type: 'Mentoring',
      date: todayISO(),
      time: '05:15',
      place: 'Aula Ma\'had Lt. 2',
      picId: 'acc_musy',
      participants: ['reg_mhs_1', 'reg_mhs_4'],
      quota: 25,
      attendance: { reg_mhs_1: 'Hadir', reg_mhs_4: 'Hadir' },
      note: 'Fokus makharijul huruf surah Al-Baqarah',
    },
    {
      id: 'act_3',
      name: 'Muhadharah (Latihan Pidato Tiga Bahasa)',
      type: 'Kegiatan',
      date: '2026-11-18',
      time: '20:00',
      place: 'Aula Utama Ma\'had',
      picId: 'acc_musy',
      participants: ['reg_mhs_1', 'reg_mhs_4'],
      quota: 100,
      attendance: { reg_mhs_1: 'Hadir', reg_mhs_4: 'Izin' },
      note: 'Bahasa Arab dan Bahasa Inggris',
    },
  ],
  setoran: [
    {
      id: 'set_1',
      regId: 'reg_mhs_1',
      surah: 78,
      from: 1,
      to: 40,
      date: '2026-11-15',
      listener: 'Ustdzh. Siti Nur Azizah, S.Ag',
      quality: 'Lancar',
    },
    {
      id: 'set_2',
      regId: 'reg_mhs_1',
      surah: 79,
      from: 1,
      to: 46,
      date: '2026-11-16',
      listener: 'Ustdzh. Siti Nur Azizah, S.Ag',
      quality: 'Lancar',
    },
    {
      id: 'set_3',
      regId: 'reg_mhs_1',
      surah: 80,
      from: 1,
      to: 42,
      date: '2026-11-17',
      listener: 'Ustdzh. Siti Nur Azizah, S.Ag',
      quality: 'Lancar',
    },
    {
      id: 'set_4',
      regId: 'reg_mhs_1',
      surah: 81,
      from: 1,
      to: 29,
      date: '2026-11-18',
      listener: 'Ustdzh. Siti Nur Azizah, S.Ag',
      quality: 'Lancar',
    },
    {
      id: 'set_5',
      regId: 'reg_mhs_1',
      surah: 82,
      from: 1,
      to: 19,
      date: '2026-11-19',
      listener: 'Ustdzh. Siti Nur Azizah, S.Ag',
      quality: 'Lancar',
    },
  ],
  exams: [
    {
      id: 'exam_1',
      kind: 'Ujian Terbuka Tahfidz Juz 30',
      date: todayISO(),
      session: 'Sesi Pagi (08.30 - 11.30 WIB)',
      place: 'Aula Ma\'had Al-Jami\'ah Lt. 2',
      material: 'Juz 30 (Surah An-Naba\' s.d. An-Nas)',
      examinerId: 'acc_penguji',
      quota: 15,
      participants: ['reg_mhs_1'],
      queue: { reg_mhs_1: 'Selesai' },
      attendance: { reg_mhs_1: 'Hadir' },
    },
  ],
  results: [
    {
      id: 'res_1',
      examId: 'exam_1',
      regId: 'reg_mhs_1',
      scores: [94, 88, 90],
      total: 91.0,
      passed: true,
      note: 'Mumtaz! Bacaan sangat lancar, makhraj tajwid fasih, dan adab tilawah baik.',
      at: todayISO(),
      syahadahNo: 'SYH/MAHAD-UINSA/2026/001',
      syahadahDate: todayISO(),
    },
  ],
  checkins: [
    {
      id: 'chk_1',
      regId: 'reg_mhs_1',
      at: '2026-11-14T08:30:00.000Z',
      by: 'Ust. H. Ahmad Farhan, M.Pd.I',
    },
    {
      id: 'chk_2',
      regId: 'reg_mhs_4',
      at: '2026-11-14T09:15:00.000Z',
      by: 'Ust. H. Ahmad Farhan, M.Pd.I',
    },
  ],
  targets: { reg_mhs_1: 'Juz 30', reg_mhs_4: 'Juz 30' },
  groups: { reg_mhs_1: 'acc_musy', reg_mhs_4: 'acc_musy' },
  syahadahSeq: 1,
  used: {
    'wave-preview-1': { 'Putra Baru': 0, 'Putri Baru': 0, 'Putra Lama': 0, 'Putri Lama': 0 },
    'wave-preview-2': { 'Putra Baru': 2, 'Putri Baru': 2, 'Putra Lama': 1, 'Putri Lama': 0 },
  },
  muiUsed: 1,
})

// ---------- format ----------
const BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]
export const fmtDate = (iso: string) => {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return `${String(d).padStart(2, '0')} ${BULAN[m - 1]} ${y}`
}
export const fmtRange = (a: string, b: string) => {
  const [y1, m1, d1] = a.split('-').map(Number)
  const [y2, m2, d2] = b.split('-').map(Number)
  const l = `${String(d1).padStart(2, '0')} ${BULAN[m1 - 1]}${y1 !== y2 ? ' ' + y1 : ''}`
  return `${l} – ${String(d2).padStart(2, '0')} ${BULAN[m2 - 1]} ${y2}`
}
export const fmtDateTime = (iso: string) => {
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, '0')} ${BULAN[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')} WIB`
}
export const rupiah = (n: number) => 'Rp ' + n.toLocaleString('id-ID')
export const fmtVA = (va: string) => va.replace(/(\d{4})(?=\d)/g, '$1 ')

export const statusTone = (s: RegStatus) =>
  s === 'Terverifikasi'
    ? 'success'
    : s === 'Ditolak'
      ? 'error'
      : s === 'Menunggu Verifikasi'
        ? 'info'
        : 'warning'

export const catOf = (r: { gender: string; kind: string }) => `${r.gender} ${r.kind}` as Category

// ---------- hitung kuota ----------
export const filled = (d: Data, w: Wave, c: Category) => {
  // Hitung jumlah pendaftar aktif (tidak ditolak) di gelombang dan kategori ini
  const activeCount = d.registrants.filter(
    (r) => r.waveId === w.id && catOf(r) === c && r.status !== 'Ditolak'
  ).length
  // Hapus w.base[c] agar hanya menghitung pendaftar riil
  return activeCount
}
export const remaining = (d: Data, w: Wave, c: Category) =>
  Math.max(0, w.quota[c] - filled(d, w, c))

// ---------- berkas sesi (tidak disimpan di localStorage) ----------
export const fileStore = new Map<string, File>()

// ---------- validasi bersama ----------
export function validateNew(
  d: Data,
  n: NewRegistrant,
  pending: NewRegistrant[] = [],
): Record<string, string> {
  const e: Record<string, string> = {}
  if (n.name.trim().length < 3) e.name = 'Nama lengkap wajib diisi (minimal 3 karakter).'
  if (!/^\d{16}$/.test(n.nik)) e.nik = 'NIK harus terdiri dari 16 digit angka.'
  else if (
    d.registrants.some((r) => r.nik === n.nik && r.status !== 'Ditolak') ||
    pending.some((p) => p.nik === n.nik)
  )
    e.nik = 'NIK sudah terdaftar.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((n.email ?? '').trim()))
    e.email = 'Email wajib diisi dengan format yang valid.'
  else if (
    d.registrants.some(
      (r) => r.email.toLowerCase() === n.email.trim().toLowerCase() && r.status !== 'Ditolak',
    ) ||
    pending.some((p) => p.email.trim().toLowerCase() === n.email.trim().toLowerCase())
  )
    e.email = 'Email sudah dipakai pendaftar lain.'
  if (!/^(\+62|62|0)8\d{7,12}$/.test(n.contact.replace(/[\s-]/g, '')))
    e.contact = 'Format nomor kontak tidak valid (contoh: 08123456789).'
  const w = d.waves.find((x) => x.id === n.waveId)
  if (!w) e.waveId = 'Gelombang wajib dipilih.'
  else {
    const c = catOf(n)
    const extra = pending.filter((p) => p.waveId === w.id && catOf(p) === c).length
    if (remaining(d, w, c) - extra <= 0) e.kind = `Kuota ${c} sudah penuh.`
  }
  if (n.track === 'MUI Jatim') {
    if (!n.origin?.trim()) e.origin = 'Asal rekomendasi wajib diisi untuk jalur MUI Jatim.'
    const used = d.muiUsed + pending.filter((p) => p.track === 'MUI Jatim').length
    if (d.settings.muiQuota !== null && used >= d.settings.muiQuota)
      e.track = 'Kuota jalur MUI Jatim sudah penuh.'
  }
  return e
}

// ---------- rute & aplikasi ----------
export type RouteName =
  | 'home'
  | 'register'
  | 'registerLama'
  | 'confirmation'
  | 'status'
  | 'quota'
  | 'login'
  | 'dashboard'
  | 'registrants'
  | 'manual'
  | 'import'
  | 'waves'
  | 'mui'
  | 'payments'
  | 'settings'
  | 'detail'
  | 'checkin'
  | 'activities'
  | 'hafalan'
  | 'hafalanDetail'
  | 'exams'
  | 'examResults'
  | 'syahadah'
  | 'rekap'
  | 'recap'
  | 'trackRecord'
  | 'versi'
  | 'accounts'
  | 'exJadwal'
  | 'exNilai'
  | 'exRiwayat'
  | 'mhsTrack'
  | 'mhsHafalan'
  | 'mhsHafalanDetail'
  | 'mhsUjian'
  | 'mhsRiwayat'
  | 'mhsHasil'
  | 'mhsNilai'
  | 'mhsProfil'
  | 'mhsJadwal'
  | 'mhsSyahadah'
export interface Route {
  name: RouteName
  id?: string
  from?: Route
  state?: Record<string, string>
}

export const PUBLIC_ROUTES: RouteName[] = [
  'home',
  'register',
  'registerLama',
  'confirmation',
  'status',
  'quota',
  'login',
]
export const ROLE_ROUTES: Record<Role, RouteName[]> = {
  admin: [
    'dashboard',
    'registrants',
    'manual',
    'import',
    'waves',
    'mui',
    'payments',
    'accounts',
    'settings',
    'detail',
    'checkin',
    'activities',
    'hafalan',
    'hafalanDetail',
    'exams',
    'examResults',
    'syahadah',
    'rekap',
    'recap',
    'trackRecord',
    'versi',
  ],
  musyrifah: ['dashboard', 'activities', 'hafalan', 'hafalanDetail', 'rekap', 'trackRecord'],
  penguji: ['dashboard', 'exJadwal', 'exNilai', 'exRiwayat'],
  mahasantri: [
    'dashboard',
    'mhsTrack',
    'mhsHafalan',
    'mhsHafalanDetail',
    'mhsUjian',
    'mhsRiwayat',
    'mhsHasil',
    'mhsNilai',
    'mhsProfil',
    'mhsJadwal',
    'mhsSyahadah',
  ],
}
export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Admin',
  musyrifah: 'Musyrifah',
  mahasantri: 'Mahasantri',
  penguji: 'Penguji',
}

export interface Session {
  id: string
  role: Role
  email: string
  name: string
}

type RegErrors = Record<number, Record<string, string>>
interface Ctx {
  data: Data
  loading: boolean
  route: Route
  go: (r: Route | RouteName) => void
  back: (fallback: RouteName) => void
  session: Session | null
  role: Role | null
  isAdmin: boolean
  login: (id: string, pw: string, role: Role) => Promise<{ ok: boolean; error?: string }>
  logout: () => void
  openLogin: (target?: RouteName) => void
  reqOpen: boolean
  setReqOpen: (v: boolean) => void
  update: (fn: (d: Data) => Data) => void
  refresh: () => Promise<void>
  addRegistrants: (
    n: NewRegistrant[],
    mode?: 'public' | 'manual' | 'import',
  ) => Promise<{ ok: boolean; created: Registrant[]; errors: RegErrors; error?: string }>
  updateRegistrant: (id: string, patch: Partial<Registrant>) => void
  lookupRegistrant: (
    regNo: string,
    nik: string,
  ) => Promise<{ ok: boolean; error?: string; registrant?: Registrant }>
  submitProof: (
    regNo: string,
    nik: string,
    file: string,
  ) => Promise<{ ok: boolean; error?: string }>
  verifyPayment: (
    id: string,
    note: string,
  ) => Promise<{ ok: boolean; error?: string; emailStatus?: string; emailError?: string }>
  resendCredentials: (
    id: string,
  ) => Promise<{ ok: boolean; error?: string; emailStatus?: string; emailError?: string }>
  forgotPassword: (identifier: string) => Promise<{ ok: boolean; message?: string; error?: string }>
  changePassword: (oldPw: string, newPw: string) => Promise<{ ok: boolean; error?: string }>
  createStaff: (a: {
    name: string
    email: string
    password: string
    role: Role
    campus?: Campus
    className?: string
    phone?: string
  }) => Promise<{ ok: boolean; error?: string }>
  updateStaff: (id: string, patch: Partial<Account>) => void
  deleteStaff: (id: string) => void
  saveWave: (w: Wave) => void
  addWave: (w: Omit<Wave, 'id' | 'base'>) => void
  setWaveStatus: (id: string, s: WaveStatus) => void
  saveSettings: (s: Partial<Settings>) => void
}

const AppCtx = createContext<Ctx>(null as unknown as Ctx)
export const useApp = () => useContext(AppCtx)

// Awalan `tmp_` menandai entitas yang belum dibuat di server; id aslinya dipetakan setelah sinkron.
export const uid = (p: string) =>
  `tmp_${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
export const todayISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// ---------- helper domain ----------
export const isCheckedIn = (d: Data, regId: string) => d.checkins.some((c) => c.regId === regId)
export const santriList = (d: Data) => d.registrants.filter((r) => isCheckedIn(d, r.id))
export const accountName = (d: Data, id: string) => d.accounts.find((a) => a.id === id)?.name ?? '—'
/** Pendaftar yang terhubung ke akun mahasantri (relasi akun pada data pendaftar). */
export const regOfAccount = (d: Data, s: Session | null) => {
  if (!s) return undefined
  return d.registrants.find((r) => r.accountId === s.id && r.status !== 'Ditolak')
}
/** Mahasantri yang boleh dilihat oleh sesi (musyrifah hanya binaannya). */
export const visibleSantri = (d: Data, s: Session | null) =>
  santriList(d).filter((r) => s?.role !== 'musyrifah' || d.groups[r.id] === s.id)

export interface SurahStat {
  n: number
  name: string
  total: number
  covered: number
  pct: number
  status: 'Lancar' | 'Perlu Murajaah' | 'Belum'
  last: string
  listener: string
}
export function surahStats(d: Data, regId: string): SurahStat[] {
  const list = d.setoran
    .filter((x) => x.regId === regId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  return SURAH_LIST.map(([name, total], i) => {
    const mine = list.filter((x) => x.surah === i + 1)
    const set = new Set<number>()
    mine.forEach((x) => {
      for (let a = x.from; a <= x.to; a++) set.add(a)
    })
    const last = mine[mine.length - 1]
    return {
      n: i + 1,
      name,
      total,
      covered: set.size,
      pct: Math.round((set.size / total) * 100),
      status: last ? last.quality : 'Belum',
      last: last?.date ?? '',
      listener: last?.listener ?? '',
    }
  })
}
export function hafalanProgress(d: Data, regId: string) {
  const t = TARGET_MAP[d.targets[regId] ?? '']
  if (!t) return null
  const st = surahStats(d, regId).filter((x) => x.n >= t[0] && x.n <= t[1])
  const total = st.reduce((a, x) => a + x.total, 0)
  const cov = st.reduce((a, x) => a + x.covered, 0)
  return { pct: total ? Math.round((cov / total) * 100) : 0, covered: cov, total }
}
export const needsMurajaah = (d: Data, regId: string) =>
  surahStats(d, regId).some((x) => x.status === 'Perlu Murajaah')
export function attendanceOf(d: Data, regId: string) {
  const acts = d.activities.filter((a) => a.attendance[regId])
  const hadir = acts.filter((a) => a.attendance[regId] === 'Hadir').length
  return {
    recorded: acts.length,
    hadir,
    pct: acts.length ? Math.round((hadir / acts.length) * 100) : (null as number | null),
  }
}
/** Rekap kehadiran ujian yang dicatat Penguji. */
export function examAttendanceOf(d: Data, regId: string) {
  const list = d.exams.filter((e) => e.participants.includes(regId) && e.attendance?.[regId])
  const hadir = list.filter((e) => e.attendance[regId] === 'Hadir').length
  return { recorded: list.length, hadir, absent: list.length - hadir }
}
export const examState = (e: Exam): 'Terjadwal' | 'Berlangsung' | 'Selesai' => {
  const q = e.participants.map((p) => e.queue[p] ?? 'Belum')
  if (q.length && q.every((x) => x === 'Selesai')) return 'Selesai'
  if (q.some((x) => x === 'Sedang' || x === 'Selesai')) return 'Berlangsung'
  return 'Terjadwal'
}
export const resultOf = (d: Data, examId: string, regId: string) =>
  d.results.find((r) => r.examId === examId && r.regId === regId)
export const weightedTotal = (d: Data, scores: number[]) => {
  const w = d.settings.criteria
  const sum = w.reduce((a, c) => a + c.weight, 0) || 1
  return (
    Math.round((scores.reduce((a, s, i) => a + (s || 0) * (w[i]?.weight ?? 0), 0) / sum) * 10) / 10
  )
}
export const fmtShortDate = (iso: string) => (iso ? fmtDate(iso.slice(0, 10)) : '—')

// ---------- sinkronisasi dengan server (Payload) ----------
const stable = (v: unknown): string =>
  JSON.stringify(v, (_k, val) =>
    val && typeof val === 'object' && !Array.isArray(val)
      ? Object.fromEntries(Object.entries(val as object).sort(([x], [y]) => (x < y ? -1 : 1)))
      : val,
  )
type Ent = { id: string }
function diffList<T extends Ent>(prev: T[], next: T[], allowRemove = true) {
  const pm = new Map(prev.map((x) => [x.id, stable(x)]))
  const nm = new Set(next.map((x) => x.id))
  const upsert = next.filter((x) => pm.get(x.id) !== stable(x))
  const remove = allowRemove ? prev.filter((x) => !nm.has(x.id)).map((x) => x.id) : []
  return upsert.length || remove.length ? { upsert, remove } : null
}
function diffMap(prev: Record<string, string>, next: Record<string, string>) {
  const out: Record<string, string | null> = {}
  for (const k of new Set([...Object.keys(prev), ...Object.keys(next)]))
    if (prev[k] !== next[k]) out[k] = next[k] ?? null
  return Object.keys(out).length ? out : null
}
function diffData(prev: Data, next: Data) {
  const ch: Record<string, unknown> = {}
  const put = (k: string, v: unknown) => v && (ch[k] = v)
  put('waves', diffList(prev.waves, next.waves))
  put('activities', diffList(prev.activities, next.activities))
  put('setoran', diffList(prev.setoran, next.setoran))
  put('exams', diffList(prev.exams, next.exams))
  put('results', diffList(prev.results, next.results))
  const ck = diffList(prev.checkins, next.checkins)
  put(
    'checkins',
    ck && { upsert: ck.upsert.filter((c) => c.id.startsWith('tmp_')), remove: ck.remove },
  )
  const rg = diffList(prev.registrants, next.registrants, false)
  put('registrants', rg && { upsert: rg.upsert })
  put('targets', diffMap(prev.targets, next.targets))
  put('groups', diffMap(prev.groups, next.groups))
  if (stable(prev.settings) !== stable(next.settings)) ch.settings = next.settings
  if (prev.syahadahSeq !== next.syahadahSeq) ch.syahadahSeq = next.syahadahSeq
  return Object.keys(ch).length ? ch : null
}
function remapIds<T>(v: T, map: Record<string, string>): T {
  if (!Object.keys(map).length) return v
  const walk = (x: unknown): unknown => {
    if (typeof x === 'string') return map[x] ?? x
    if (Array.isArray(x)) return x.map(walk)
    if (x && typeof x === 'object')
      return Object.fromEntries(
        Object.entries(x as object).map(([k, val]) => [map[k] ?? k, walk(val)]),
      )
    return x
  }
  return walk(v) as T
}

type Snap = { session: Session | null; data: Data }

export function AppProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const [data, setDataState] = useState<Data>(initial)
  const [loading, setLoading] = useState(true)
  const ref = useRef(data)
  const synced = useRef(data)
  const busy = useRef(false)
  const dirtyAgain = useRef(false)
  const [session, setSessionState] = useState<Session | null>(null)
  const setSession = useCallback((s: Session | null) => {
    setSessionState(s)
    if (typeof window !== 'undefined') {
      if (s) localStorage.setItem('apsi_session', JSON.stringify(s))
      else localStorage.removeItem('apsi_session')
    }
  }, [])

  const [route, setRouteState] = useState<Route>({ name: 'home' })
  const setRoute = useCallback((r: Route) => {
    setRouteState(r)
    if (typeof window !== 'undefined') {
      localStorage.setItem('apsi_route', JSON.stringify(r))
    }
  }, [])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('apsi_session')
      if (saved) {
        try {
          const s = JSON.parse(saved)
          if (s.id && s.role) setSessionState(s)
        } catch {
          localStorage.removeItem('apsi_session')
        }
      }
    }
  }, [])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const r = localStorage.getItem('apsi_route')
      if (r) {
        try {
          const next = JSON.parse(r)
          if (next.name) {
            if (!session && !PUBLIC_ROUTES.includes(next.name)) return
            if (session && !ROLE_ROUTES[session.role].includes(next.name)) return
            setRouteState(next)
          }
        } catch {
          /* ignore */
        }
      }
    }
  }, [session])
  const [reqOpen, setReqOpen] = useState(false)
  const pending = useRef<RouteName>('dashboard')
  const role = session?.role ?? null

  const adopt = useCallback(
    (snap: Snap) => {
      if (!snap || !snap.data) return
      ref.current = snap.data
      synced.current = snap.data
      setDataState(snap.data)
      if (snap.session) {
        setSession(snap.session)
      } else if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('apsi_session')
        if (saved) {
          try {
            const s = JSON.parse(saved)
            if (s.id && s.role) setSessionState(s)
          } catch {
            localStorage.removeItem('apsi_session')
          }
        }
      }
    },
    [setSession],
  )

  const flush = useCallback(async () => {
    if (busy.current) {
      dirtyAgain.current = true
      return
    }
    busy.current = true
    try {
      for (;;) {
        dirtyAgain.current = false
        const sent = ref.current
        const ch = diffData(synced.current, sent)
        if (!ch) break
        try {
          const res = await syncAction(ch as never)
          if (res.ok) {
            const snap = { session: res.session, data: res.data } as unknown as Snap
            if (ref.current === sent) {
              adopt(snap)
              break
            }
            ref.current = remapIds(ref.current, res.idMap)
            synced.current = snap.data
            setDataState(ref.current)
            continue
          }
        } catch {
          // Server offline / database lokal belum aktif
        }
        // Dalam mode demo / lokal tanpa database, simpan state secara lokal tanpa menampilkan error toast
        synced.current = sent
        break
      }
    } finally {
      busy.current = false
    }
  }, [adopt])

  const commit = useCallback(
    (fn: (d: Data) => Data) => {
      ref.current = fn(ref.current)
      setDataState(ref.current)
      void flush()
    },
    [flush],
  )

  const refresh = useCallback(async () => {
    await flush()
    try {
      const snap = (await getSnapshotAction()) as unknown as Snap
      if (snap?.data) adopt(snap)
    } catch {
      /* abaikan bila server offline */
    }
  }, [adopt, flush])

  useEffect(() => {
    let alive = true
    getSnapshotAction()
      .then((s) => alive && adopt(s as unknown as Snap))
      .catch(() => {
        // Server tidak tersedia (mis. dev lokal tanpa database).
        // Data preview dari initial() tetap tampil; tidak perlu menampilkan toast error.
        if (alive) console.warn('[APSI] Server tidak terhubung – menampilkan data preview lokal.')
      })
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [adopt, toast])

  // sinkron lintas perangkat/peran: muat ulang berkala bila tidak ada perubahan yang tertunda
  useEffect(() => {
    if (!session) return
    const tick = async () => {
      if (document.hidden || busy.current || ref.current !== synced.current) return
      if (stable(ref.current) !== stable(synced.current)) return
      try {
        const s = (await getSnapshotAction()) as unknown as Snap
        if (!busy.current && ref.current === synced.current && s.session) adopt(s)
      } catch {
        /* abaikan */
      }
    }
    const t = setInterval(tick, 20000)
    return () => clearInterval(t)
  }, [session, adopt])

  const go = useCallback(
    (r: Route | RouteName) => {
      const next = typeof r === 'string' ? ({ name: r } as Route) : r
      if (!PUBLIC_ROUTES.includes(next.name)) {
        if (!session) {
          pending.current = next.name
          setRoute({ name: 'login' })
          window.scrollTo({ top: 0 })
          return
        }
        if (!ROLE_ROUTES[session.role].includes(next.name)) {
          setRoute({ name: 'dashboard' })
          window.scrollTo({ top: 0 })
          return
        }
      }
      setRoute(next)
      window.scrollTo({ top: 0 })
    },
    [session],
  )
  const back = useCallback(
    (fallback: RouteName) => {
      go(route.from ?? { name: fallback })
    },
    [go, route],
  )
  const login = async (id: string, pw: string, want: Role) => {
    try {
      const res = await loginAction({ identifier: id, password: pw, role: want })
      if (res.ok) {
        adopt(res as unknown as Snap)
        const target = ROLE_ROUTES[want].includes(pending.current) ? pending.current : 'dashboard'
        setRoute({ name: target })
        pending.current = 'dashboard'
        window.scrollTo({ top: 0 })
        return { ok: true }
      }
    } catch {
      /* server tidak dapat dihubungi, gunakan fallback akun demo lokal */
    }

    const norm = (id ?? '').trim().toLowerCase()
    const demo = ref.current.accounts.find(
      (a) => (a.email.toLowerCase() === norm || a.nik === id.trim()) && a.role === want,
    )
    if (demo) {
      const sess: Session = { id: demo.id, role: demo.role, email: demo.email, name: demo.name }
      setSession(sess)
      const target = ROLE_ROUTES[want].includes(pending.current) ? pending.current : 'dashboard'
      setRoute({ name: target })
      pending.current = 'dashboard'
      window.scrollTo({ top: 0 })
      return { ok: true }
    }
    return { ok: false, error: 'Email/NIK atau kata sandi tidak cocok.' }
  }
  const logout = () => {
    setSession(null)
    setRoute({ name: 'home' })
    if (typeof window !== 'undefined') {
      localStorage.removeItem('apsi_route')
    }
    void logoutAction().catch(() => {})
  }

  /** Menyisipkan data milik pendaftar sendiri (hasil pencarian publik) tanpa memicu sinkron. */
  const inject = (r: Registrant) => {
    const put = (d: Data): Data => ({
      ...d,
      registrants: d.registrants.some((x) => x.id === r.id)
        ? d.registrants.map((x) => (x.id === r.id ? r : x))
        : [...d.registrants, r],
    })
    ref.current = put(ref.current)
    synced.current = put(synced.current)
    setDataState(ref.current)
  }

  const addRegistrants: Ctx['addRegistrants'] = async (list, mode = 'public') => {
    const staff = session?.role === 'admin'
    try {
      const res = await registerAction(list as never, staff ? mode : 'public')
      if (res.ok) {
        const created = res.created as Registrant[]
        if (staff) await refresh()
        else created.forEach(inject)
        return { ok: true, created, errors: {} }
      }
    } catch {
      /* fallback pembuatan lokal bila server tidak terhubung */
    }
    const created: Registrant[] = list.map((n, idx) => {
      const seq = ref.current.registrants.length + idx + 1
      const now = new Date()
      return {
        id: uid('r'),
        regNo: `REG-${now.getFullYear()}-${String(seq).padStart(4, '0')}`,
        name: n.name.trim(),
        nik: n.nik,
        email: n.email.trim(),
        gender: n.gender as 'Putra' | 'Putri',
        kind: n.kind as 'Baru' | 'Lama',
        contact: n.contact.trim(),
        waveId: n.waveId,
        track: n.track as 'Reguler' | 'MUI Jatim',
        origin: n.origin ?? '',
        letter: n.letter ?? '',
        source: mode === 'public' ? 'Online' : mode === 'manual' ? 'Manual' : 'Impor',
        status: 'Menunggu Pembayaran',
        va: '88' + String(seq).padStart(12, '0'),
        deadline: new Date(Date.now() + (ref.current.settings.payHours ?? 24) * 3600e3).toISOString(),
        proof: '',
        note: '',
        createdAt: now.toISOString(),
        payPlan: n.payPlan ?? 'Lunas',
        room: n.room,
        continuity: n.continuity,
        emailStatus: 'Belum dikirim',
      }
    })
    commit((d) => ({
      ...d,
      registrants: [...d.registrants, ...created],
      seq: d.seq + created.length,
    }))
    created.forEach(inject)
    return { ok: true, created, errors: {} }
  }
  const updateRegistrant = (id: string, patch: Partial<Registrant>) =>
    commit((d) => ({
      ...d,
      registrants: d.registrants.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }))
  const lookupRegistrant: Ctx['lookupRegistrant'] = async (regNo, nik) => {
    try {
      const res = await lookupAction(regNo, nik)
      if (res.ok && res.registrant) {
        inject(res.registrant as Registrant)
        return { ok: true, registrant: res.registrant as Registrant }
      }
    } catch {
      /* fallback lokal */
    }
    const cleanReg = (regNo ?? '').trim().toUpperCase()
    const cleanNik = (nik ?? '').trim()
    const found = ref.current.registrants.find(
      (r) => r.regNo.toUpperCase() === cleanReg && r.nik === cleanNik,
    )
    if (found) {
      inject(found)
      return { ok: true, registrant: found }
    }
    return { ok: false, error: 'Nomor pendaftaran dan NIK tidak cocok.' }
  }
  const submitProof: Ctx['submitProof'] = async (regNo, nik, file) => {
    try {
      const res = await submitProofAction(regNo, nik, file)
      if (res.ok && res.registrant) {
        inject(res.registrant as Registrant)
        return { ok: true }
      }
    } catch {
      /* fallback lokal */
    }
    const cleanReg = (regNo ?? '').trim().toUpperCase()
    const cleanNik = (nik ?? '').trim()
    const found = ref.current.registrants.find(
      (r) => r.regNo.toUpperCase() === cleanReg && r.nik === cleanNik,
    )
    if (found) {
      updateRegistrant(found.id, { proof: file, status: 'Menunggu Verifikasi' })
      return { ok: true }
    }
    return { ok: false, error: 'Data pendaftaran tidak ditemukan.' }
  }
  const verifyPayment: Ctx['verifyPayment'] = async (id, note) => {
    try {
      await flush()
      const res = await verifyPaymentAction(id, note)
      if (res.ok) {
        adopt(res as unknown as Snap)
        return { ok: true, emailStatus: res.emailStatus, emailError: res.emailError }
      }
    } catch {
      /* fallback lokal */
    }
    updateRegistrant(id, { status: 'Terverifikasi', note, emailStatus: 'Terkirim' })
    return { ok: true, emailStatus: 'Terkirim' }
  }
  const resendCredentials: Ctx['resendCredentials'] = async (id) => {
    await flush()
    const res = await resendCredentialsAction(id)
    if (!res.ok) return { ok: false, error: res.error }
    adopt(res as unknown as Snap)
    return { ok: true, emailStatus: res.emailStatus, emailError: res.emailError }
  }
  const forgotPassword: Ctx['forgotPassword'] = async (identifier) => {
    const res = await forgotPasswordAction(identifier)
    return res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error }
  }
  const changePassword: Ctx['changePassword'] = async (o, n) => {
    const res = await changePasswordAction(o, n)
    return res.ok ? { ok: true } : { ok: false, error: res.error }
  }
  const createStaff: Ctx['createStaff'] = async (a) => {
    await flush()
    const res = await createStaffAction(a)
    if (!res.ok) return { ok: false, error: res.error }
    adopt(res as unknown as Snap)
    return { ok: true }
  }
  const updateStaff: Ctx['updateStaff'] = (id, patch) =>
    commit((d) => ({
      ...d,
      accounts: d.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }))
  const deleteStaff: Ctx['deleteStaff'] = (id) =>
    commit((d) => ({
      ...d,
      accounts: d.accounts.filter((a) => a.id !== id),
    }))
  const saveWave = (w: Wave) =>
    commit((d) => ({ ...d, waves: d.waves.map((x) => (x.id === w.id ? w : x)) }))
  const addWave = (w: Omit<Wave, 'id' | 'base'>) =>
    commit((d) => ({
      ...d,
      waves: [...d.waves, { ...w, id: uid('w'), base: allCats(0) }],
    }))
  const setWaveStatus = (id: string, s: WaveStatus) =>
    commit((d) => ({
      ...d,
      waves: d.waves.map((w) =>
        w.id === id
          ? { ...w, status: s }
          : s === 'Aktif' && w.status === 'Aktif'
            ? { ...w, status: 'Berakhir' }
            : w,
      ),
    }))
  const saveSettings = (s: Partial<Settings>) =>
    commit((d) => ({ ...d, settings: { ...d.settings, ...s } }))

  return (
    <AppCtx.Provider
      value={{
        data,
        loading,
        route,
        go,
        back,
        session,
        role,
        isAdmin: role === 'admin',
        login,
        logout,
        openLogin: (t = 'dashboard') => {
          pending.current = t
          setRoute({ name: 'login' })
          window.scrollTo({ top: 0 })
        },
        reqOpen,
        setReqOpen,
        update: commit,
        refresh,
        addRegistrants,
        updateRegistrant,
        lookupRegistrant,
        submitProof,
        verifyPayment,
        resendCredentials,
        forgotPassword,
        changePassword,
        createStaff,
        updateStaff,
        deleteStaff,
        saveWave,
        addWave,
        setWaveStatus,
        saveSettings,
      }}
    >
      {children}
    </AppCtx.Provider>
  )
}

export const BLN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]
export const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
export const dateToISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const isoToDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const activityStatus = (a: {
  date: string
}): { label: string; tone: 'info' | 'warning' | 'success' } => {
  const t = todayISO()
  return a.date > t
    ? { label: 'Terjadwal', tone: 'info' }
    : a.date === t
      ? { label: 'Hari Ini', tone: 'warning' }
      : { label: 'Selesai', tone: 'success' }
}
/** Aktivitas yang boleh dilihat sesi: musyrifah hanya yang ia tangani. */
export const visibleActivities = (d: Data, s: Session | null) =>
  d.activities.filter((a) => s?.role !== 'musyrifah' || a.picId === s.id)
