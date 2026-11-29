'use client'
import { useEffect, useState, type ReactNode } from 'react'
import {
  Button,
  Field,
  Icon,
  Logo,
  Modal,
  StatCard,
  StatusBadge,
  copyText,
  csvEscape,
  downloadFile,
  fileStoreKey,
  useToast,
  type IconName,
} from './ui'
import {
  CAMPUSES,
  CATS,
  ROLE_LABEL,
  catOf,
  fileStore,
  filled,
  fmtDate,
  fmtDateTime,
  fmtVA,
  remaining,
  rupiah,
  statusTone,
  useApp,
  validateNew,
  type Account,
  type Campus,
  type Category,
  type Data,
  type NewRegistrant,
  type Registrant,
  type Role,
  type RouteName,
  type Wave,
} from './store'
import { displayWave } from './public'
import { SettingsExtras } from './settingsx'

type NavItem = { icon: IconName; label: string; to: RouteName; match?: RouteName[] }
const NAV_ADMIN: NavItem[] = [
  { icon: 'grid', label: 'Dashboard', to: 'dashboard' },
  { icon: 'users', label: 'Pendaftar', to: 'registrants' },
  { icon: 'upload', label: 'Impor & Input Manual', to: 'import', match: ['import', 'manual'] },
  { icon: 'calendar', label: 'Gelombang & Kuota', to: 'waves' },
  { icon: 'handshake', label: 'Jalur MUI Jatim', to: 'mui' },
  { icon: 'card', label: 'Pembayaran', to: 'payments' },
  { icon: 'scan', label: 'Check-In', to: 'checkin' },
  { icon: 'event', label: 'Kegiatan & Mentoring', to: 'activities' },
  { icon: 'book', label: 'Hafalan', to: 'hafalan', match: ['hafalan', 'hafalanDetail'] },
  { icon: 'exam', label: 'Ujian', to: 'exams', match: ['exams', 'examResults', 'syahadah'] },
  {
    icon: 'chart',
    label: 'Rekap & Track Record',
    to: 'rekap',
    match: ['rekap', 'recap', 'trackRecord'],
  },
  { icon: 'user', label: 'Kelola Akun', to: 'accounts' },
  { icon: 'settings', label: 'Pengaturan', to: 'settings', match: ['settings', 'versi'] },
]
const NAV_MUSY: NavItem[] = [
  { icon: 'grid', label: 'Dashboard', to: 'dashboard' },
  { icon: 'event', label: 'Kegiatan & Mentoring', to: 'activities' },
  { icon: 'book', label: 'Hafalan', to: 'hafalan', match: ['hafalan', 'hafalanDetail'] },
  { icon: 'chart', label: 'Rekap', to: 'rekap', match: ['rekap', 'trackRecord'] },
]
const NAV_PENGUJI: NavItem[] = [
  { icon: 'calendar', label: 'Jadwal Ujian', to: 'exJadwal', match: ['dashboard', 'exJadwal'] },
  { icon: 'exam', label: 'Penilaian', to: 'exNilai' },
  { icon: 'file', label: 'Riwayat', to: 'exRiwayat' },
]

function detailGroup(from?: RouteName): RouteName {
  return from === 'payments'
    ? 'payments'
    : from === 'mui'
      ? 'mui'
      : from === 'checkin'
        ? 'checkin'
        : 'registrants'
}

export function AdminShell({
  title,
  crumb,
  actions,
  children,
  showBack,
}: {
  title: string
  crumb: string
  actions?: ReactNode
  children: ReactNode
  showBack?: boolean
}) {
  const { route, go, back, logout, role, session } = useApp()
  const nav = role === 'musyrifah' ? NAV_MUSY : role === 'penguji' ? NAV_PENGUJI : NAV_ADMIN
  const cur = route.name === 'detail' ? detailGroup(route.from?.name) : route.name
  const portal =
    role === 'musyrifah'
      ? 'PANEL MUSYRIFAH'
      : role === 'penguji'
        ? 'PANEL PENGUJI'
        : 'PANEL ADMINISTRATOR'
  const initials =
    (session?.name ?? 'A')
      .replace(/[^A-Za-z ]/g, '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((x) => x[0])
      .join('')
      .toUpperCase() || 'A'
  return (
    <div className="admin-layout">
      <aside className="sidebar">
        <Logo onClick={() => go('home')} />
        <div className="admin-label">{portal}</div>
        <nav className="side-nav">
          {nav.map((n) => {
            const active = (n.match ?? [n.to]).includes(cur)
            return (
              <button key={n.label} className={active ? 'active' : ''} onClick={() => go(n.to)}>
                <Icon name={n.icon} />
                <span>{n.label}</span>
                {active && <Icon name="chevron" size={15} />}
              </button>
            )
          })}
        </nav>
        <div className="admin-profile">
          <div className="avatar">{initials}</div>
          <div>
            <strong>{session?.name ?? 'Admin'}</strong>
            <small>
              {role === 'musyrifah'
                ? 'Musyrifah'
                : role === 'penguji'
                  ? 'Penguji'
                  : 'Administrator'}
            </small>
          </div>
          <button aria-label="Situs publik" title="Situs publik" onClick={() => go('home')}>
            <Icon name="home" size={17} />
          </button>
          <button aria-label="Keluar" title="Keluar" onClick={logout}>
            <Icon name="logout" size={17} />
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <header className="admin-header">
          <div>
            <div className="breadcrumb">
              {showBack && (
                <button className="back-link" onClick={() => back('dashboard')}>
                  ← Kembali
                </button>
              )}
              {role === 'musyrifah' ? 'Musyrifah' : role === 'penguji' ? 'Penguji' : 'Admin'}{' '}
              <span>/</span> {crumb}
            </div>
            <h1>{title}</h1>
          </div>
          <div className="header-actions">
            {actions}
            <Button kind="ghost" icon="logout" onClick={logout}>
              Keluar
            </Button>
          </div>
        </header>
        {children}
      </main>
    </div>
  )
}

function useViewFile() {
  const toast = useToast()
  return (id: string, kind: 'letter' | 'proof' | 'mou', name: string) => {
    const f = fileStore.get(fileStoreKey(id, kind))
    if (!f)
      return toast(
        `Berkas "${name}" tidak tersedia untuk dipratinjau (hanya tersimpan selama sesi unggah).`,
        'error',
      )
    const url = URL.createObjectURL(f)
    window.open(url, '_blank')
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
}

function QuotaTable({ data, w }: { data: Data; w: Wave }) {
  return (
    <div className="table-wrap compact">
      <table>
        <thead>
          <tr>
            <th>KATEGORI</th>
            <th>KUOTA</th>
            <th>TERISI</th>
            <th>SISA</th>
            <th>STATUS</th>
          </tr>
        </thead>
        <tbody>
          {CATS.map((c) => {
            const left = remaining(data, w, c)
            return (
              <tr key={c}>
                <td>
                  <strong>{c}</strong>
                </td>
                <td>{w.quota[c]}</td>
                <td>{filled(data, w, c)}</td>
                <td>
                  <strong className="green">{left}</strong>
                </td>
                <td>
                  <StatusBadge tone={left <= 0 ? 'neutral' : left < 10 ? 'warning' : 'success'}>
                    {left <= 0 ? 'Terkunci' : left < 10 ? 'Hampir Penuh' : 'Tersedia'}
                  </StatusBadge>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

const waveName = (d: Data, id: string) => d.waves.find((w) => w.id === id)?.name ?? '—'

// ---------- Dashboard ----------
export function DashboardScreen() {
  const { data, go } = useApp()
  const w = displayWave(data)
  const c = (s: Registrant['status']) => data.registrants.filter((r) => r.status === s).length
  const recent = [...data.registrants].reverse().slice(0, 8)
  return (
    <AdminShell
      title="Dashboard"
      crumb="Dashboard"
      actions={
        <>
          <Button kind="secondary" icon="upload" onClick={() => go('import')}>
            Impor Berkas
          </Button>
          <Button icon="plus" onClick={() => go('manual')}>
            Input Manual
          </Button>
        </>
      }
    >
      <div className="summary-grid">
        <StatCard label="TOTAL PENDAFTAR" value={data.registrants.length} icon="users" />
        <StatCard label="MENUNGGU PEMBAYARAN" value={c('Menunggu Pembayaran')} icon="clock" warm />
        <StatCard label="MENUNGGU VERIFIKASI" value={c('Menunggu Verifikasi')} icon="file" warm />
        <StatCard label="TERVERIFIKASI" value={c('Terverifikasi')} icon="check" />
        <StatCard
          label="JALUR MUI JATIM"
          value={data.registrants.filter((r) => r.track === 'MUI Jatim').length}
          icon="handshake"
        />
        <StatCard label="DITOLAK" value={c('Ditolak')} icon="alert" error />
      </div>
      <div className="admin-grid">
        <section className="content-card span-7">
          <div className="card-heading">
            <div>
              <span className="overline">PENDAFTAR TERBARU</span>
              <h2>Aktivitas Terakhir</h2>
            </div>
            <Button kind="ghost" onClick={() => go('registrants')}>
              Lihat Semua
            </Button>
          </div>
          {recent.length === 0 ? (
            <Empty text="Belum ada pendaftar." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>NAMA</th>
                    <th>KATEGORI</th>
                    <th>STATUS</th>
                    <th>AKSI</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.name}</strong>
                      </td>
                      <td>{catOf(r)}</td>
                      <td>
                        <StatusBadge tone={statusTone(r.status)}>{r.status}</StatusBadge>
                      </td>
                      <td>
                        <button
                          className="text-action"
                          onClick={() =>
                            go({ name: 'detail', id: r.id, from: { name: 'dashboard' } })
                          }
                        >
                          <Icon name="eye" size={15} />
                          Lihat
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="content-card span-5">
          <div className="card-heading">
            <div>
              <span className="overline">KUOTA</span>
              <h2>{w?.name ?? 'Gelombang'}</h2>
            </div>
            {w && (
              <StatusBadge tone={w.status === 'Aktif' ? 'success' : 'info'}>{w.status}</StatusBadge>
            )}
          </div>
          {w && <QuotaTable data={data} w={w} />}
        </section>
      </div>
    </AdminShell>
  )
}

function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <Icon name="file" size={26} />
      <p>{text}</p>
      {action}
    </div>
  )
}

// ---------- Daftar pendaftar / pembayaran ----------
export function RegistrantsScreen({ mode }: { mode: 'all' | 'payments' }) {
  const { data, go } = useApp()
  const [q, setQ] = useState('')
  const [st, setSt] = useState('')
  const pay = mode === 'payments'
  const rows = [...data.registrants]
    .reverse()
    .filter(
      (r) =>
        (!st || r.status === st) &&
        (!q || [r.name, r.regNo, r.nik, r.va].some((v) => v.toLowerCase().includes(q.toLowerCase()))),
    )
  const exportCsv = () => {
    const head = [
      'No. Pendaftaran',
      'Nama',
      'NIK',
      'Email',
      'Kategori',
      'Kontak',
      'Gelombang',
      'Jalur',
      'Status',
      'Nomor VA',
    ]
    const lines = rows.map((r) =>
      [
        r.regNo,
        r.name,
        r.nik,
        r.email,
        catOf(r),
        r.contact,
        waveName(data, r.waveId),
        r.track,
        r.status,
        r.va,
      ]
        .map(csvEscape)
        .join(','),
    )
    downloadFile(pay ? 'pembayaran.csv' : 'pendaftar.csv', [head.join(','), ...lines].join('\n'))
  }
  const me = { name: mode === 'all' ? 'registrants' : 'payments' } as const
  return (
    <AdminShell
      title={pay ? 'Pembayaran' : 'Pendaftar'}
      crumb={pay ? 'Pembayaran' : 'Pendaftar'}
      actions={
        <>
          <Button kind="secondary" icon="download" onClick={exportCsv} disabled={!rows.length}>
            Ekspor CSV
          </Button>
          {!pay && (
            <Button icon="plus" onClick={() => go('manual')}>
              Tambah Pendaftar
            </Button>
          )}
        </>
      }
    >
      <section className="content-card">
        <div className="filter-bar">
          <div className="search wide">
            <Icon name="search" size={16} />
            <input
              placeholder="Cari nama, no. pendaftaran, NIK, atau VA..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <select className="filter-select" value={st} onChange={(e) => setSt(e.target.value)}>
            <option value="">Semua status</option>
            <option>Menunggu Pembayaran</option>
            <option>Menunggu Verifikasi</option>
            <option>Terverifikasi</option>
            <option>Ditolak</option>
          </select>
        </div>
        {rows.length === 0 ? (
          <Empty
            text={
              data.registrants.length
                ? 'Tidak ada data yang cocok dengan filter.'
                : 'Belum ada pendaftar.'
            }
            action={
              !data.registrants.length ? (
                <Button kind="secondary" onClick={() => go('manual')}>
                  Input Pendaftar Manual
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>NO. PENDAFTARAN</th>
                  <th>NAMA</th>
                  {pay ? (
                    <>
                      <th>NOMOR VA</th>
                      <th>NOMINAL</th>
                    </>
                  ) : (
                    <>
                      <th>KATEGORI</th>
                      <th>KAMPUS &amp; GEDUNG</th>
                      <th>GELOMBANG</th>
                      <th>JALUR</th>
                    </>
                  )}
                  <th>STATUS</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.regNo}</td>
                    <td>
                      <div>
                        <strong>{r.name}</strong>
                        {r.nim && (
                          <small style={{ color: '#4a5b51', display: 'block', fontSize: '0.75rem' }}>
                            NIM: {r.nim}
                          </small>
                        )}
                      </div>
                    </td>
                    {pay ? (
                      <>
                        <td>{fmtVA(r.va)}</td>
                        <td>{rupiah(data.settings.fee)}</td>
                      </>
                    ) : (
                      <>
                        <td>{catOf(r)}</td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#135438' }}>
                              {r.campus || 'Ahmad Yani'}
                            </span>
                            <span style={{ fontSize: '0.75rem', color: '#687b70' }}>
                              {r.building ||
                                (r.gender === 'Putra' ? 'Gedung Al-Ghazali' : 'Gedung Az-Zahra')}
                            </span>
                          </div>
                        </td>
                        <td>{waveName(data, r.waveId)}</td>
                        <td>{r.track}</td>
                      </>
                    )}
                    <td>
                      <StatusBadge tone={statusTone(r.status)}>{r.status}</StatusBadge>
                    </td>
                    <td>
                      {r.status === 'Menunggu Verifikasi' ? (
                        <Button
                          kind="secondary"
                          onClick={() => go({ name: 'detail', id: r.id, from: me })}
                        >
                          Verifikasi
                        </Button>
                      ) : (
                        <button
                          className="text-action"
                          onClick={() => go({ name: 'detail', id: r.id, from: me })}
                        >
                          <Icon name="eye" size={15} />
                          Lihat
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminShell>
  )
}

// ---------- Input Manual ----------
export function ImportTabs({ active }: { active: 'import' | 'manual' }) {
  const { go } = useApp()
  return (
    <div className="seg">
      <button className={active === 'import' ? 'on' : ''} onClick={() => go('import')}>
        Impor Berkas
      </button>
      <button className={active === 'manual' ? 'on' : ''} onClick={() => go('manual')}>
        Input Manual
      </button>
    </div>
  )
}

export function ManualScreen() {
  const { data, go, addRegistrants } = useApp()
  const toast = useToast()
  const def = data.waves.find((w) => w.status === 'Aktif') ?? data.waves[0]
  const [f, setF] = useState({
    name: '',
    nik: '',
    email: '',
    gender: '',
    kind: '',
    contact: '',
    waveId: def?.id ?? '',
    track: 'Reguler',
    origin: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (k: string, v: string) => {
    setF((p) => ({ ...p, [k]: v }))
    setErrors((e) => ({ ...e, [k]: '' }))
  }
  const w = data.waves.find((x) => x.id === f.waveId)
  const cat = f.gender && f.kind ? (`${f.gender} ${f.kind}` as Category) : null
  const left = w && cat ? remaining(data, w, cat) : null
  const submit = async () => {
    const e: Record<string, string> = {}
    if (!f.gender) e.gender = 'Pilih jenis kelamin.'
    if (!f.kind) e.kind = 'Pilih kategori.'
    const n: NewRegistrant = {
      name: f.name,
      nik: f.nik,
      email: f.email.trim(),
      gender: (f.gender || 'Putra') as 'Putra',
      kind: (f.kind || 'Baru') as 'Baru',
      contact: f.contact,
      waveId: f.waveId,
      track: f.track as 'Reguler',
      origin: f.origin,
      source: 'Manual',
    }
    const v = validateNew(data, n)
    if (!f.gender || !f.kind) delete v.kind
    setErrors({ ...e, ...v })
    if (Object.keys({ ...e, ...v }).length) return
    const res = await addRegistrants([n], 'manual')
    if (!res.ok) {
      setErrors(res.errors[0] ?? {})
      return toast(res.error ?? 'Gagal menyimpan pendaftar.', 'error')
    }
    const r = res.created[0]
    toast(`Pendaftar disimpan. VA ${fmtVA(r.va)} diterbitkan.`)
    go({ name: 'detail', id: r.id, from: { name: 'registrants' } })
  }
  return (
    <AdminShell
      title="Input Pendaftar Manual"
      crumb="Impor & Input Manual"
      actions={<ImportTabs active="manual" />}
    >
      <div className="admin-grid">
        <section className="content-card span-8">
          <div className="card-heading">
            <div>
              <span className="overline">DATA CALON MAHASANTRI</span>
              <h2>Informasi Pendaftar</h2>
            </div>
            <span className="required-note">* Wajib diisi</span>
          </div>
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault()
              submit()
            }}
            noValidate
          >
            <Field label="NAMA LENGKAP *" error={errors.name}>
              <input
                value={f.name}
                onChange={(e) => set('name', e.target.value)}
                placeholder="Masukkan nama sesuai identitas"
              />
            </Field>
            <Field label="NIK *" error={errors.nik} hint="16 digit nomor induk kependudukan">
              <input
                value={f.nik}
                inputMode="numeric"
                maxLength={16}
                onChange={(e) => set('nik', e.target.value.replace(/\D/g, ''))}
                placeholder="Masukkan NIK"
              />
            </Field>
            <Field label="JENIS KELAMIN *" error={errors.gender}>
              <select value={f.gender} onChange={(e) => set('gender', e.target.value)}>
                <option value="">Pilih jenis kelamin</option>
                <option value="Putra">Putra</option>
                <option value="Putri">Putri</option>
              </select>
            </Field>
            <Field label="KATEGORI PENDAFTARAN *" error={errors.kind}>
              <select value={f.kind} onChange={(e) => set('kind', e.target.value)}>
                <option value="">Pilih kategori</option>
                <option value="Baru">Mahasantri Baru</option>
                <option value="Lama">Mahasantri Lama</option>
              </select>
            </Field>
            <Field label="EMAIL *" error={errors.email} hint="Penerima kredensial akun Mahasantri">
              <input
                type="email"
                value={f.email}
                onChange={(e) => set('email', e.target.value)}
                placeholder="nama@email.com"
              />
            </Field>
            <Field label="NOMOR KONTAK *" error={errors.contact}>
              <input
                value={f.contact}
                onChange={(e) => set('contact', e.target.value)}
                placeholder="Contoh: 08123456789"
              />
            </Field>
            <Field label="GELOMBANG *" error={errors.waveId}>
              <select value={f.waveId} onChange={(e) => set('waveId', e.target.value)}>
                {data.waves.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} ({x.status})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="JALUR PENDAFTARAN *" error={errors.track}>
              <select value={f.track} onChange={(e) => set('track', e.target.value)}>
                <option value="Reguler">Reguler</option>
                <option value="MUI Jatim">Kerja Sama MUI Jatim</option>
              </select>
            </Field>
            {f.track === 'MUI Jatim' && (
              <Field label="ASAL REKOMENDASI *" error={errors.origin}>
                <input
                  value={f.origin}
                  onChange={(e) => set('origin', e.target.value)}
                  placeholder="Contoh: MUI Kab. Sidoarjo"
                />
              </Field>
            )}
          </form>
          <div className="form-footer">
            <Button kind="secondary" onClick={() => go('registrants')}>
              Batal
            </Button>
            <Button icon="arrow" onClick={submit}>
              Simpan & Terbitkan VA
            </Button>
          </div>
        </section>
        <aside className="span-4 side-stack">
          <div className="content-card quota-summary">
            <span className="overline">RINGKASAN PENDAFTARAN</span>
            <h2>Sisa Kuota</h2>
            {w && cat ? (
              <>
                <div className="quota-big">
                  <strong>{left}</strong>
                  <span>
                    dari {w.quota[cat]}
                    <br />
                    {cat}
                  </span>
                </div>
                <div className="progress">
                  <i
                    style={{
                      width: `${w.quota[cat] ? Math.min(100, (filled(data, w, cat) / w.quota[cat]) * 100) : 100}%`,
                    }}
                  />
                </div>
                <small>{filled(data, w, cat)} tempat telah terisi</small>
              </>
            ) : (
              <p className="muted-p">Pilih jenis kelamin dan kategori untuk melihat sisa kuota.</p>
            )}
          </div>
          <div className="content-card cost-card">
            <div className="soft-icon">
              <Icon name="card" />
            </div>
            <span>BIAYA TINGGAL</span>
            <strong>{rupiah(data.settings.fee)}</strong>
            <small>per tahun akademik</small>
            <div className="divider" />
            <p>
              Nomor Virtual Account akan diterbitkan setelah data disimpan. Batas waktu bayar:{' '}
              {data.settings.payHours} jam setelah VA terbit.
            </p>
          </div>
        </aside>
      </div>
    </AdminShell>
  )
}

// ---------- Gelombang & Kuota ----------
const emptyWave = { name: '', open: '', close: '' }
export function WavesScreen() {
  const { data, saveWave, addWave, setWaveStatus, saveSettings } = useApp()
  const toast = useToast()

  const [campusFilter, setCampusFilter] = useState<'all' | Campus>('all')

  // Modal kelola gelombang (Edit info dasar, kuota kategori & kuota khusus, serta batas waktu jadi satu popup)
  const [modal, setModal] = useState<null | {
    id?: string
    campus: Campus
    v: typeof emptyWave
    quota: Record<Category, string>
    muiQuota: string
    payHours: string
    reminderHours: string
    e: Record<string, string>
  }>(null)

  const openWaveModal = (targetWave?: Wave) => {
    const currentMui =
      data.settings.muiQuota === null || data.settings.muiQuota === undefined
        ? ''
        : String(data.settings.muiQuota)
    if (targetWave) {
      setModal({
        id: targetWave.id,
        campus: targetWave.campus || 'Ahmad Yani',
        v: { name: targetWave.name, open: targetWave.open, close: targetWave.close },
        quota: Object.fromEntries(CATS.map((c) => [c, String(targetWave.quota[c])])) as Record<Category, string>,
        muiQuota: currentMui,
        payHours: String(data.settings.payHours),
        reminderHours: String(data.settings.reminderHours),
        e: {},
      })
    } else {
      setModal({
        campus: campusFilter !== 'all' ? campusFilter : 'Ahmad Yani',
        v: { name: '', open: '', close: '' },
        quota: Object.fromEntries(CATS.map((c) => [c, '60'])) as Record<Category, string>,
        muiQuota: currentMui,
        payHours: String(data.settings.payHours),
        reminderHours: String(data.settings.reminderHours),
        e: {},
      })
    }
  }

  const submitWave = () => {
    if (!modal) return
    const { v, id, quota, muiQuota, payHours, reminderHours, campus } = modal
    const e: Record<string, string> = {}

    if (!v.name.trim()) e.name = 'Nama gelombang wajib diisi.'
    if (!v.open) e.open = 'Tanggal buka wajib diisi.'
    if (!v.close) e.close = 'Tanggal tutup wajib diisi.'
    else if (v.open && v.close < v.open) e.close = 'Tanggal tutup tidak boleh sebelum tanggal buka.'

    // Validasi kuota kategori
    const targetWave = id ? data.waves.find((x) => x.id === id) : null
    CATS.forEach((c) => {
      const n = Number(quota[c])
      if (!Number.isInteger(n) || n < 0 || quota[c] === '') {
        e[c] = 'Angka bulat ≥ 0.'
      } else if (targetWave && n < filled(data, targetWave, c)) {
        e[c] = `Min. ${filled(data, targetWave, c)} (sudah terisi).`
      }
    })

    // Validasi kuota khusus MUI Jatim
    if (muiQuota.trim() !== '' && (!/^\d+$/.test(muiQuota.trim()) || Number(muiQuota) < 0)) {
      e.muiQuota = 'Isi angka bulat ≥ 0 atau kosongkan.'
    }

    // Validasi batas waktu bayar
    const h = Number(payHours),
      r = Number(reminderHours)
    if (!Number.isInteger(h) || h < 1 || h > 720) e.h = 'Isi 1–720 jam.'
    if (!Number.isInteger(r) || r < 0 || r >= (h || 0)) e.r = 'Harus lebih kecil dari durasi bayar.'

    if (Object.keys(e).length) {
      setModal({ ...modal, e })
      return toast('Periksa isian yang bertanda merah.', 'error')
    }

    const parsedQuota = Object.fromEntries(CATS.map((c) => [c, Number(quota[c])])) as Record<Category, number>
    const parsedMui = muiQuota.trim() === '' ? null : Number(muiQuota.trim())

    if (id && targetWave) {
      saveWave({
        ...targetWave,
        name: v.name.trim(),
        campus,
        open: v.open,
        close: v.close,
        quota: parsedQuota,
      })
      saveSettings({ payHours: h, reminderHours: r, muiQuota: parsedMui })
      toast(`Perubahan ${v.name.trim()} (${campus}) & pengaturan kuota berhasil disimpan.`)
    } else {
      addWave({
        name: v.name.trim(),
        campus,
        open: v.open,
        close: v.close,
        status: 'Terjadwal',
        quota: parsedQuota,
      })
      saveSettings({ payHours: h, reminderHours: r, muiQuota: parsedMui })
      toast(`Gelombang baru ${v.name.trim()} (${campus}) berhasil ditambahkan (Terjadwal).`)
    }
    setModal(null)
  }

  const tone = (s: Wave['status']) =>
    s === 'Aktif' ? 'success' : s === 'Terjadwal' ? 'info' : 'neutral'

  const filteredWaves =
    campusFilter === 'all'
      ? data.waves
      : data.waves.filter((w) => (w.campus || 'Ahmad Yani') === campusFilter)

  return (
    <AdminShell
      title="Kelola Gelombang & Kuota"
      crumb="Gelombang & Kuota"
      actions={
        <Button kind="secondary" icon="plus" onClick={() => openWaveModal()}>
          Tambah Gelombang
        </Button>
      }
    >
      <div className="admin-grid">
        <section className="content-card span-12">
          <div className="card-heading">
            <div>
              <span className="overline">MANAJEMEN GELOMBANG PENDAFTARAN</span>
              <h2>Daftar Gelombang Pendaftaran</h2>
            </div>
            <span style={{ fontSize: '0.85rem', color: '#687b70' }}>
              💡 Klik baris gelombang atau tombol <strong>Kelola / Edit</strong> untuk mengatur kuota kategori &amp; batas waktu bayar
            </span>
          </div>

          {/* Segmented Tab Pemisahan Kampus */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1rem',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <div className="seg">
              <button
                className={campusFilter === 'all' ? 'on' : ''}
                onClick={() => setCampusFilter('all')}
              >
                Semua Kampus ({data.waves.length})
              </button>
              <button
                className={campusFilter === 'Ahmad Yani' ? 'on' : ''}
                onClick={() => setCampusFilter('Ahmad Yani')}
              >
                Kampus Ahmad Yani ({data.waves.filter((w) => (w.campus || 'Ahmad Yani') === 'Ahmad Yani').length})
              </button>
              <button
                className={campusFilter === 'Gunung Anyar' ? 'on' : ''}
                onClick={() => setCampusFilter('Gunung Anyar')}
              >
                Kampus Gunung Anyar ({data.waves.filter((w) => w.campus === 'Gunung Anyar').length})
              </button>
            </div>
            <span style={{ fontSize: '0.82rem', color: '#557264' }}>
              Menampilkan: <strong>{campusFilter === 'all' ? 'Seluruh Kampus' : `Kampus ${campusFilter}`}</strong>
            </span>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>KAMPUS</th>
                  <th>GELOMBANG</th>
                  <th>PERIODE BUKA</th>
                  <th>PERIODE TUTUP</th>
                  <th>STATUS</th>
                  <th>TOTAL KUOTA</th>
                  <th>RINCIAN KUOTA</th>
                  <th>TERISI</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {filteredWaves.map((x) => {
                  const totalQ = Object.values(x.quota).reduce((a, b) => a + b, 0)
                  const totalFilled = CATS.reduce((a, c) => a + filled(data, x, c), 0)
                  const waveCampus = x.campus || 'Ahmad Yani'
                  return (
                    <tr
                      key={x.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => openWaveModal(x)}
                      title="Klik untuk membuka popup edit kuota & batas waktu"
                    >
                      <td>
                        <span
                          className="badge"
                          style={{
                            background: waveCampus === 'Ahmad Yani' ? '#e8f5ed' : '#e0f2fe',
                            color: waveCampus === 'Ahmad Yani' ? '#135438' : '#0369a1',
                            fontWeight: 600,
                            fontSize: '0.78rem',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            display: 'inline-block',
                          }}
                        >
                          {waveCampus}
                        </span>
                      </td>
                      <td>
                        <strong>{x.name}</strong>
                      </td>
                      <td>{fmtDate(x.open)}</td>
                      <td>{fmtDate(x.close)}</td>
                      <td>
                        <StatusBadge tone={tone(x.status)}>{x.status}</StatusBadge>
                      </td>
                      <td>
                        <strong>{totalQ}</strong> mahasantri
                      </td>
                      <td>
                        <div style={{ fontSize: '0.8rem', color: '#4d6358', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <span>Putra Baru: <strong>{x.quota['Putra Baru']}</strong></span>
                          <span>Putra Lama: <strong>{x.quota['Putra Lama']}</strong></span>
                          <span>Putri Baru: <strong>{x.quota['Putri Baru']}</strong></span>
                          <span>Putri Lama: <strong>{x.quota['Putri Lama']}</strong></span>
                        </div>
                      </td>
                      <td>
                        <span style={{ color: totalFilled > 0 ? '#135438' : '#777', fontWeight: 700 }}>
                          {totalFilled} santri
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }} onClick={(e) => e.stopPropagation()}>
                          <Button
                            kind="ghost"
                            onClick={() => openWaveModal(x)}
                          >
                            Kelola / Edit
                          </Button>
                          {x.status !== 'Aktif' && (
                            <Button
                              kind="secondary"
                              onClick={() => {
                                setWaveStatus(x.id, 'Aktif')
                                toast(`${x.name} (${waveCampus}) diaktifkan.`)
                              }}
                            >
                              Aktifkan
                            </Button>
                          )}
                          {x.status === 'Aktif' && (
                            <Button
                              kind="danger"
                              onClick={() => {
                                setWaveStatus(x.id, 'Berakhir')
                                toast(`${x.name} (${waveCampus}) diakhiri.`)
                              }}
                            >
                              Akhiri
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* POPUP KELOLA GELOMBANG: INFO, KUOTA PER KATEGORI & BATAS WAKTU JADI SATU */}
      {modal && (
        <Modal
          title={modal.id ? `Kelola ${modal.v.name || 'Gelombang'}` : 'Tambah Gelombang Baru'}
          wide
          onClose={() => setModal(null)}
          footer={
            <>
              <Button kind="secondary" onClick={() => setModal(null)}>
                Batal
              </Button>
              <Button onClick={submitWave} icon="check">
                {modal.id ? 'Simpan Perubahan' : 'Tambah Gelombang'}
              </Button>
            </>
          }
        >
          <div style={{ display: 'grid', gap: '1.25rem', textAlign: 'left' }}>
            {/* Bagian 1: Informasi Dasar Gelombang */}
            <div>
              <span className="overline" style={{ color: '#135438' }}>1. INFORMASI JADWAL GELOMBANG</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', marginTop: '0.4rem' }}>
                <Field label="LOKASI KAMPUS *">
                  <select
                    value={modal.campus}
                    onChange={(e) =>
                      setModal({
                        ...modal,
                        campus: e.target.value as Campus,
                      })
                    }
                  >
                    {CAMPUSES.map((c) => (
                      <option key={c} value={c}>
                        Kampus {c}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="NAMA GELOMBANG *" error={modal.e.name}>
                  <input
                    value={modal.v.name}
                    onChange={(e) =>
                      setModal({
                        ...modal,
                        v: { ...modal.v, name: e.target.value },
                        e: { ...modal.e, name: '' },
                      })
                    }
                    placeholder="Contoh: Gelombang 1"
                  />
                </Field>
                <Field label="TANGGAL BUKA *" error={modal.e.open}>
                  <input
                    type="date"
                    value={modal.v.open}
                    onChange={(e) =>
                      setModal({
                        ...modal,
                        v: { ...modal.v, open: e.target.value },
                        e: { ...modal.e, open: '' },
                      })
                    }
                  />
                </Field>
                <Field label="TANGGAL TUTUP *" error={modal.e.close}>
                  <input
                    type="date"
                    value={modal.v.close}
                    onChange={(e) =>
                      setModal({
                        ...modal,
                        v: { ...modal.v, close: e.target.value },
                        e: { ...modal.e, close: '' },
                      })
                    }
                  />
                </Field>
              </div>
            </div>

            {/* Bagian 2: Kuota Per Kategori & Kuota Khusus */}
            <div>
              <span className="overline" style={{ color: '#135438' }}>2. ALOKASI KUOTA KATEGORI &amp; KUOTA KHUSUS</span>
              <p style={{ margin: '0.2rem 0 0.6rem', fontSize: '0.82rem', color: '#667a70' }}>
                Tentukan batas maksimal kuota mahasantri per kategori serta alokasi kuota khusus (Jalur Kerja Sama MUI Jatim).
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
                {CATS.map((c) => {
                  const targetW = modal.id ? data.waves.find((x) => x.id === modal.id) : null
                  const used = targetW ? filled(data, targetW, c) : 0
                  return (
                    <div
                      key={c}
                      style={{
                        border: '1px solid #dce7e1',
                        borderRadius: 8,
                        padding: '0.75rem',
                        background: '#fafcfb',
                      }}
                    >
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#20382c', marginBottom: 4 }}>
                        {c}
                      </label>
                      <input
                        className={`cell-input ${modal.e[c] ? 'bad' : ''}`}
                        style={{ width: '100%', boxSizing: 'border-box', height: 38 }}
                        inputMode="numeric"
                        value={modal.quota[c] ?? ''}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, '')
                          setModal({
                            ...modal,
                            quota: { ...modal.quota, [c]: val },
                            e: { ...modal.e, [c]: '' },
                          })
                        }}
                        placeholder="0"
                      />
                      {modal.e[c] && <small className="field-error">{modal.e[c]}</small>}
                      {targetW && (
                        <small style={{ display: 'block', marginTop: 4, color: '#557264', fontSize: '0.75rem' }}>
                          Terisi saat ini: <strong>{used}</strong>
                        </small>
                      )}
                    </div>
                  )
                })}

                {/* Kuota Khusus Jalur Kerja Sama MUI Jatim */}
                <div
                  style={{
                    border: '1px solid #b7dfca',
                    borderRadius: 8,
                    padding: '0.75rem',
                    background: '#f2f9f5',
                  }}
                >
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#135438', marginBottom: 4 }}>
                    🤝 Kuota Khusus (MUI Jatim)
                  </label>
                  <input
                    className={`cell-input ${modal.e.muiQuota ? 'bad' : ''}`}
                    style={{ width: '100%', boxSizing: 'border-box', height: 38, borderColor: '#a3d4bb' }}
                    inputMode="numeric"
                    value={modal.muiQuota ?? ''}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '')
                      setModal({
                        ...modal,
                        muiQuota: val,
                        e: { ...modal.e, muiQuota: '' },
                      })
                    }}
                    placeholder="Contoh: 30 (Kosongkan bila tak dibatasi)"
                  />
                  {modal.e.muiQuota && <small className="field-error">{modal.e.muiQuota}</small>}
                  <small style={{ display: 'block', marginTop: 4, color: '#2d6a4f', fontSize: '0.75rem' }}>
                    Terisi saat ini: <strong>{data.registrants.filter((r) => r.track === 'MUI Jatim').length}</strong> pendaftar
                  </small>
                </div>
              </div>
            </div>

            {/* Bagian 3: Batas Waktu Bayar Virtual Account */}
            <div style={{ background: '#f5faf7', border: '1px solid #c2e2d0', borderRadius: 8, padding: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
                <Icon name="clock" size={18} />
                <span className="overline" style={{ color: '#135438', margin: 0 }}>3. PENGATURAN BATAS WAKTU BAYAR (VA)</span>
              </div>
              <p style={{ margin: '0 0 0.8rem', fontSize: '0.82rem', color: '#557264' }}>
                Atur tenggat waktu penyelesaian pembayaran Virtual Account (VA) bagi pendaftar gelombang ini.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem' }}>
                <Field label="DURASI BAYAR SETELAH VA TERBIT" error={modal.e.h}>
                  <div className="input-suffix">
                    <input
                      inputMode="numeric"
                      value={modal.payHours}
                      onChange={(e) =>
                        setModal({
                          ...modal,
                          payHours: e.target.value.replace(/\D/g, ''),
                          e: { ...modal.e, h: '' },
                        })
                      }
                    />
                    <span>Jam</span>
                  </div>
                </Field>
                <Field label="PENGINGAT SEBELUM TENGGAT" error={modal.e.r}>
                  <div className="input-suffix">
                    <input
                      inputMode="numeric"
                      value={modal.reminderHours}
                      onChange={(e) =>
                        setModal({
                          ...modal,
                          reminderHours: e.target.value.replace(/\D/g, ''),
                          e: { ...modal.e, r: '' },
                        })
                      }
                    />
                    <span>Jam</span>
                  </div>
                </Field>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </AdminShell>
  )
}

// ---------- Jalur MUI ----------
export function MuiScreen() {
  const { data, go } = useApp()
  const view = useViewFile()
  const [q, setQ] = useState('')
  const all = data.registrants.filter((r) => r.track === 'MUI Jatim')
  const rows = all.filter(
    (r) =>
      !q ||
      r.name.toLowerCase().includes(q.toLowerCase()) ||
      r.origin.toLowerCase().includes(q.toLowerCase()),
  )
  const waiting = all.filter(
    (r) => r.status === 'Menunggu Pembayaran' || r.status === 'Menunggu Verifikasi',
  ).length

  return (
    <AdminShell
      title="Jalur Kerja Sama MUI Jatim"
      crumb="Jalur Khusus"
      actions={
        <Button kind="secondary" icon="calendar" onClick={() => go('waves')}>
          Atur Kuota di Menu Gelombang
        </Button>
      }
    >
      <div className="summary-grid">
        <StatCard label="KUOTA JALUR" value={data.settings.muiQuota ?? 'Belum diatur'} icon="users" />
        <StatCard label="TERDAFTAR" value={all.length} icon="file" />
        <StatCard label="MENUNGGU VERIFIKASI" value={waiting} icon="clock" warm />
      </div>
      <div className="admin-grid">
        <section className="content-card span-12">
          <div className="card-heading">
            <div>
              <span className="overline">PENDAFTAR KHUSUS</span>
              <h2>Daftar Rekomendasi Kerja Sama MUI Jatim</h2>
            </div>
            <div className="search">
              <Icon name="search" size={16} />
              <input
                placeholder="Cari nama atau asal..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>
          {rows.length === 0 ? (
            <Empty text="Belum ada pendaftar jalur MUI Jatim." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>NAMA</th>
                    <th>ASAL REKOMENDASI</th>
                    <th>SURAT REKOMENDASI</th>
                    <th>STATUS</th>
                    <th>AKSI</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.name}</strong>
                      </td>
                      <td>{r.origin || '—'}</td>
                      <td>
                        {r.letter ? (
                          <button
                            className="file-link"
                            onClick={() => view(r.id, 'letter', r.letter)}
                          >
                            <Icon name="file" size={15} />
                            {r.letter}
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <StatusBadge tone={statusTone(r.status)}>{r.status}</StatusBadge>
                      </td>
                      <td>
                        {r.status === 'Terverifikasi' || r.status === 'Ditolak' ? (
                          <button
                            className="text-action"
                            onClick={() => go({ name: 'detail', id: r.id, from: { name: 'mui' } })}
                          >
                            <Icon name="eye" size={15} />
                            Lihat
                          </button>
                        ) : (
                          <Button
                            kind="secondary"
                            onClick={() => go({ name: 'detail', id: r.id, from: { name: 'mui' } })}
                          >
                            Verifikasi
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  )
}

// ---------- Detail & Verifikasi ----------
export function DetailScreen() {
  const { data, route, updateRegistrant, verifyPayment, resendCredentials } = useApp()
  const toast = useToast()
  const view = useViewFile()
  const [busy, setBusy] = useState(false)
  const r = data.registrants.find((x) => x.id === route.id)
  const [note, setNote] = useState(r?.note ?? '')
  const [reject, setReject] = useState(false)
  const [rerr, setRerr] = useState('')
  if (!r)
    return (
      <AdminShell title="Detail Pendaftar" crumb="Pendaftar" showBack>
        <section className="content-card">
          <Empty text="Pendaftar tidak ditemukan." />
        </section>
      </AdminShell>
    )
  const final = r.status === 'Terverifikasi' || r.status === 'Ditolak'
  const rows: [string, string][] = [
    ['Nama Lengkap', r.name],
    ['NIK', r.nik],
    ...(r.nim ? [['NIM (Nomor Induk Mahasiswa)', r.nim] as [string, string]] : []),
    ['Jenis Kelamin', r.gender === 'Putra' ? 'Putra (laki-laki)' : 'Putri (perempuan)'],
    ['Kategori', `Mahasantri ${catOf(r)}`],
    ['Kampus Tujuan', r.campus || 'Ahmad Yani'],
    [
      'Gedung / Asrama',
      r.building || r.room || (r.gender === 'Putra' ? 'Gedung Al-Ghazali' : 'Gedung Az-Zahra'),
    ],
    ['Email', r.email || '—'],
    ['Kontak', r.contact],
    ['Gelombang', waveName(data, r.waveId)],
    ['Jalur', r.track],
    ['Asal Rekomendasi', r.origin || '—'],
    ['Sumber Data', r.source],
    ['Tanggal Daftar', fmtDateTime(r.createdAt)],
    ...(r.parentName
      ? ([
          ['Nama Orang Tua / Wali', r.parentName],
          ['Pekerjaan Orang Tua', r.parentJob || '—'],
          ['No. HP Orang Tua', r.parentPhone || '—'],
        ] as [string, string][])
      : []),
    ...(r.quranSkill
      ? ([
          ['Kemampuan Baca Al-Qur’an', r.quranSkill],
          ['Hafalan Sebelumnya', r.priorHafalan || '—'],
        ] as [string, string][])
      : []),
    ...(r.hasScholarship
      ? ([['Penerima Beasiswa', `Ya (${r.scholarshipName || 'Beasiswa Tahfidz/KIP'})`]] as [
          string,
          string,
        ][])
      : []),
    ...(r.payPlan
      ? ([
          ['Skema Pembayaran', r.payPlan],
          ['Status Kelanjutan', r.continuity || '—'],
        ] as [string, string][])
      : []),
  ]
  return (
    <AdminShell title="Detail & Verifikasi Pendaftar" crumb="Pendaftar / Detail" showBack>
      <div className="detail-status">
        <div>
          <div className="avatar large">
            {r.name
              .split(' ')
              .slice(0, 2)
              .map((s) => s[0])
              .join('')
              .toUpperCase()}
          </div>
          <div>
            <span className="overline">NO. PENDAFTARAN</span>
            <h2>{r.regNo}</h2>
          </div>
        </div>
        <StatusBadge tone={statusTone(r.status)}>{r.status}</StatusBadge>
      </div>
      <div className="admin-grid">
        <section className="content-card span-7">
          <div className="card-heading">
            <div>
              <span className="overline">PROFIL</span>
              <h2>Data Pendaftar</h2>
            </div>
          </div>
          <div className="data-grid">
            {rows.map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          {r.track === 'MUI Jatim' && (
            <div className="document-row">
              <div className="file-big">
                <Icon name="file" />
              </div>
              <div>
                <small>SURAT REKOMENDASI</small>
                <strong>{r.letter || 'Belum diunggah'}</strong>
              </div>
              {r.letter && (
                <Button kind="secondary" icon="eye" onClick={() => view(r.id, 'letter', r.letter)}>
                  Lihat Berkas
                </Button>
              )}
            </div>
          )}
        </section>
        <aside className="content-card span-5 payment-card">
          <div className="card-heading">
            <div>
              <span className="overline">PEMBAYARAN</span>
              <h2>Informasi Pembayaran</h2>
            </div>
            <StatusBadge tone={statusTone(r.status)}>{r.status}</StatusBadge>
          </div>
          <div className="va-box">
            <small>NOMOR VIRTUAL ACCOUNT</small>
            <strong>{fmtVA(r.va)}</strong>
            <button
              onClick={async () =>
                toast((await copyText(r.va)) ? 'Nomor VA disalin.' : 'Gagal menyalin.')
              }
            >
              <Icon name="copy" size={16} />
              Salin
            </button>
          </div>
          <div className="payment-data">
            <div>
              <small>NOMINAL</small>
              <strong>{rupiah(data.settings.fee)}</strong>
            </div>
            <div>
              <small>BATAS WAKTU</small>
              <strong>{fmtDateTime(r.deadline)}</strong>
            </div>
          </div>
          <div className="proof">
            <div>
              <Icon name="file" />
              <div>
                <small>BUKTI PEMBAYARAN / MOU</small>
                <strong>{r.proof || 'Belum diunggah'}</strong>
              </div>
            </div>
            {r.proof && (
              <Button kind="secondary" icon="eye" onClick={() => view(r.id, 'proof', r.proof)}>
                Periksa
              </Button>
            )}
          </div>
        </aside>
        {r.status === 'Terverifikasi' && (
          <section className="content-card span-12">
            <div className="card-heading">
              <div>
                <span className="overline">AKUN MAHASANTRI</span>
                <h2>Kredensial Login</h2>
              </div>
              <StatusBadge
                tone={
                  r.emailStatus === 'Terkirim'
                    ? 'success'
                    : r.emailStatus === 'Gagal'
                      ? 'error'
                      : 'warning'
                }
              >
                Email {r.emailStatus ?? 'Belum dikirim'}
              </StatusBadge>
            </div>
            <p className="muted-p">
              Akun login dikirim ke <strong>{r.email}</strong>
              {r.emailSentAt ? ` pada ${fmtDateTime(r.emailSentAt)}` : ''}. Kata sandi sementara
              tidak ditampilkan di sini.
              {r.emailError ? ` Kendala: ${r.emailError}` : ''}
            </p>
            <Button
              kind="secondary"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                const res = await resendCredentials(r.id)
                setBusy(false)
                if (!res.ok) return toast(res.error ?? 'Gagal mengirim ulang.', 'error')
                if (res.emailStatus === 'Terkirim')
                  toast('Kredensial baru dikirim ke email pendaftar.')
                else toast(`Email gagal dikirim: ${res.emailError}`, 'error')
              }}
            >
              Kirim Ulang Kredensial
            </Button>
          </section>
        )}
        <section className="content-card span-12">
          <div className="notes-actions">
            <Field label="CATATAN ADMIN">
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Tambahkan catatan verifikasi (opsional)"
              />
            </Field>
            <div>
              <Button
                kind="secondary"
                onClick={() => {
                  updateRegistrant(r.id, { note })
                  toast('Catatan disimpan.')
                }}
              >
                Simpan Catatan
              </Button>
              <Button
                kind="danger"
                icon="close"
                disabled={final}
                onClick={() => {
                  setRerr('')
                  setReject(true)
                }}
              >
                Tolak
              </Button>
              <Button
                icon="check"
                disabled={final || busy}
                onClick={async () => {
                  setBusy(true)
                  const res = await verifyPayment(r.id, note)
                  setBusy(false)
                  if (!res.ok) return toast(res.error ?? 'Verifikasi gagal.', 'error')
                  if (res.emailStatus === 'Terkirim')
                    toast(`Pembayaran diverifikasi. Kredensial dikirim ke ${r.email}.`)
                  else
                    toast(
                      `Pembayaran diverifikasi, tetapi email gagal dikirim: ${res.emailError}`,
                      'error',
                    )
                }}
              >
                {busy ? 'Memproses…' : 'Verifikasi Pembayaran'}
              </Button>
            </div>
          </div>
        </section>
      </div>
      {reject && (
        <Modal
          title="Tolak Pendaftaran"
          onClose={() => setReject(false)}
          footer={
            <>
              <Button kind="secondary" onClick={() => setReject(false)}>
                Batal
              </Button>
              <Button
                kind="danger"
                onClick={() => {
                  if (!note.trim()) return setRerr('Alasan penolakan wajib diisi pada catatan.')
                  updateRegistrant(r.id, { status: 'Ditolak', note })
                  setReject(false)
                  toast('Pendaftaran ditolak.', 'error')
                }}
              >
                Ya, Tolak
              </Button>
            </>
          }
        >
          <p className="muted-p">
            Pendaftaran {r.name} akan ditolak dan kuota kategori dikembalikan.
          </p>
          <Field label="ALASAN PENOLAKAN" error={rerr}>
            <textarea
              value={note}
              onChange={(e) => {
                setNote(e.target.value)
                setRerr('')
              }}
              placeholder="Tulis alasan penolakan"
            />
          </Field>
        </Modal>
      )}
    </AdminShell>
  )
}

// ---------- Pengaturan ----------
export function SettingsScreen() {
  const { data, saveSettings, logout } = useApp()
  const toast = useToast()
  const [fee, setFee] = useState(String(data.settings.fee))
  const [err, setErr] = useState('')
  const verified = data.registrants.filter((r) => r.status === 'Terverifikasi')
  const sent = verified.filter((r) => r.emailStatus === 'Terkirim').length
  const failed = verified.filter((r) => r.emailStatus === 'Gagal').length
  return (
    <AdminShell title="Pengaturan" crumb="Pengaturan">
      <div className="admin-grid">
        <section className="content-card span-6">
          <div className="card-heading">
            <div>
              <span className="overline">BIAYA</span>
              <h2>Biaya Tinggal</h2>
            </div>
          </div>
          <Field label="BIAYA TINGGAL PER TAHUN (RP)" error={err}>
            <input
              inputMode="numeric"
              value={fee}
              onChange={(e) => {
                setFee(e.target.value.replace(/\D/g, ''))
                setErr('')
              }}
            />
          </Field>
          <Button
            icon="check"
            onClick={() => {
              if (!fee || Number(fee) <= 0) return setErr('Isi nominal lebih dari 0.')
              saveSettings({ fee: Number(fee) })
              toast('Biaya tinggal disimpan.')
            }}
          >
            Simpan
          </Button>
        </section>
        <section className="content-card span-6">
          <div className="card-heading">
            <div>
              <span className="overline">AKUN MAHASANTRI</span>
              <h2>Pengiriman Kredensial</h2>
            </div>
          </div>
          <p className="muted-p">
            Akun Mahasantri dibuat otomatis saat Admin memverifikasi pembayaran. Kata sandi
            sementara dikirim ke email yang diisi saat mendaftar. Kirim ulang tersedia di halaman
            detail pendaftar.
          </p>
          <div className="cost-line">
            <span>Terverifikasi</span>
            <strong>{verified.length}</strong>
          </div>
          <div className="cost-line">
            <span>Email terkirim</span>
            <strong>{sent}</strong>
          </div>
          <div className="cost-line">
            <span>Email gagal terkirim</span>
            <strong>{failed}</strong>
          </div>
        </section>
        <SettingsExtras />
        <section className="content-card span-12">
          <div className="card-heading">
            <div>
              <span className="overline">AKUN</span>
              <h2>Sesi Admin</h2>
            </div>
            <Button kind="secondary" icon="logout" onClick={logout}>
              Keluar
            </Button>
          </div>
        </section>
      </div>
    </AdminShell>
  )
}

// ---------- Kelola Akun (CRUD Mandiri) ----------
export function AccountsScreen() {
  const { data, session, createStaff, updateStaff, deleteStaff } = useApp()
  const toast = useToast()

  const [roleTab, setRoleTab] = useState<'all' | Role>('all')
  const [campusTab, setCampusTab] = useState<'all' | Campus>('all')
  const [q, setQ] = useState('')

  // Modal Tambah
  const [addModal, setAddModal] = useState(false)
  const [fAdd, setFAdd] = useState<{
    name: string
    email: string
    role: Role
    password: string
    campus: Campus
    className: string
  }>({
    name: '',
    email: '',
    role: 'musyrifah',
    password: '',
    campus: 'Ahmad Yani',
    className: '',
  })
  const [errAdd, setErrAdd] = useState<Record<string, string>>({})

  // Modal Edit
  const [editTarget, setEditTarget] = useState<Account | null>(null)
  const [fEdit, setFEdit] = useState<{
    name: string
    email: string
    role: Role
    campus: Campus
    className: string
    newPassword?: string
  }>({
    name: '',
    email: '',
    role: 'musyrifah',
    campus: 'Ahmad Yani',
    className: '',
    newPassword: '',
  })
  const [errEdit, setErrEdit] = useState<Record<string, string>>({})

  // Modal Hapus
  const [delTarget, setDelTarget] = useState<Account | null>(null)

  const openEdit = (a: Account) => {
    setEditTarget(a)
    setFEdit({
      name: a.name,
      email: a.email,
      role: a.role,
      campus: a.campus || 'Ahmad Yani',
      className: a.className || '',
      newPassword: '',
    })
    setErrEdit({})
  }

  const submitAdd = async () => {
    const e: Record<string, string> = {}
    if (fAdd.name.trim().length < 3) e.name = 'Nama lengkap minimal 3 karakter.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fAdd.email.trim()))
      e.email = 'Format email tidak valid.'
    else if (
      data.accounts.some((a) => a.email.toLowerCase() === fAdd.email.trim().toLowerCase())
    )
      e.email = 'Email sudah terdaftar.'
    if (fAdd.password.length < 8) e.password = 'Kata sandi minimal 8 karakter.'

    if (Object.keys(e).length) return setErrAdd(e)

    const res = await createStaff({
      name: fAdd.name.trim(),
      email: fAdd.email.trim(),
      role: fAdd.role,
      password: fAdd.password,
    })

    if (!res.ok) return setErrAdd({ email: res.error ?? 'Gagal membuat akun.' })

    // Update data tambahan (kampus & className)
    const newCreated = data.accounts.find(
      (a) => a.email.toLowerCase() === fAdd.email.trim().toLowerCase(),
    )
    if (newCreated && (fAdd.campus || fAdd.className)) {
      updateStaff(newCreated.id, {
        campus: fAdd.campus,
        className: fAdd.className.trim() || undefined,
      })
    }

    toast(`Akun ${ROLE_LABEL[fAdd.role]} (${fAdd.name.trim()}) berhasil ditambahkan.`)
    setAddModal(false)
    setFAdd({
      name: '',
      email: '',
      role: 'musyrifah',
      password: '',
      campus: 'Ahmad Yani',
      className: '',
    })
  }

  const submitEdit = () => {
    if (!editTarget) return
    const e: Record<string, string> = {}
    if (fEdit.name.trim().length < 3) e.name = 'Nama lengkap minimal 3 karakter.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fEdit.email.trim()))
      e.email = 'Format email tidak valid.'
    else if (
      data.accounts.some(
        (a) =>
          a.id !== editTarget.id &&
          a.email.toLowerCase() === fEdit.email.trim().toLowerCase(),
      )
    )
      e.email = 'Email sudah digunakan akun lain.'
    if (fEdit.newPassword && fEdit.newPassword.length < 8)
      e.newPassword = 'Kata sandi baru minimal 8 karakter.'

    if (Object.keys(e).length) return setErrEdit(e)

    const patch: Partial<Account> = {
      name: fEdit.name.trim(),
      email: fEdit.email.trim(),
      role: fEdit.role,
      campus: fEdit.campus,
      className: fEdit.className.trim() || undefined,
    }
    if (fEdit.newPassword) {
      patch.password = fEdit.newPassword
    }

    updateStaff(editTarget.id, patch)
    toast(`Perubahan akun ${fEdit.name.trim()} berhasil disimpan.`)
    setEditTarget(null)
  }

  const submitDelete = () => {
    if (!delTarget) return
    if (delTarget.id === session?.id) {
      toast('Anda tidak dapat menghapus akun yang sedang digunakan saat ini.', 'error')
      setDelTarget(null)
      return
    }
    deleteStaff(delTarget.id)
    toast(`Akun ${delTarget.name} telah dihapus.`)
    setDelTarget(null)
  }

  // Filter List
  const filtered = data.accounts.filter((a) => {
    if (roleTab !== 'all' && a.role !== roleTab) return false
    if (campusTab !== 'all' && (a.campus || 'Ahmad Yani') !== campusTab) return false
    if (q.trim()) {
      const match =
        a.name.toLowerCase().includes(q.toLowerCase()) ||
        a.email.toLowerCase().includes(q.toLowerCase()) ||
        (a.className && a.className.toLowerCase().includes(q.toLowerCase()))
      if (!match) return false
    }
    return true
  })

  const countRole = (r: Role) => data.accounts.filter((a) => a.role === r).length

  const roleBadgeTone = (r: Role) => {
    switch (r) {
      case 'admin':
        return 'neutral'
      case 'musyrifah':
        return 'success'
      case 'penguji':
        return 'warning'
      case 'mahasantri':
        return 'info'
    }
  }

  return (
    <AdminShell
      title="Kelola Akun"
      crumb="Kelola Akun"
      actions={
        <Button
          icon="plus"
          onClick={() => {
            setErrAdd({})
            setAddModal(true)
          }}
        >
          Tambah Akun
        </Button>
      }
    >
      <div className="summary-grid">
        <StatCard label="TOTAL AKUN PENGGUNA" value={data.accounts.length} icon="users" />
        <StatCard label="ADMINISTRATOR" value={countRole('admin')} icon="settings" />
        <StatCard label="MUSYRIFAH" value={countRole('musyrifah')} icon="book" warm />
        <StatCard label="PENGUJI UJIAN" value={countRole('penguji')} icon="exam" />
        <StatCard label="MAHASANTRI" value={countRole('mahasantri')} icon="user" />
      </div>

      <section className="content-card" style={{ marginTop: '1.25rem' }}>
        <div className="card-heading">
          <div>
            <span className="overline">MANAJEMEN PENGGUNA & HAK AKSES</span>
            <h2>Daftar Akun Pengguna</h2>
          </div>
          <span style={{ fontSize: '0.85rem', color: '#557264' }}>
            Kelola kredensial, peran, penempatan kampus, dan kelas musyrifah
          </span>
        </div>

        {/* Filter bar: Role Segment + Campus Segment + Search */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem',
            marginBottom: '1.25rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <div className="seg">
              <button
                className={roleTab === 'all' ? 'on' : ''}
                onClick={() => setRoleTab('all')}
              >
                Semua Peran ({data.accounts.length})
              </button>
              <button
                className={roleTab === 'admin' ? 'on' : ''}
                onClick={() => setRoleTab('admin')}
              >
                Admin ({countRole('admin')})
              </button>
              <button
                className={roleTab === 'musyrifah' ? 'on' : ''}
                onClick={() => setRoleTab('musyrifah')}
              >
                Musyrifah ({countRole('musyrifah')})
              </button>
              <button
                className={roleTab === 'penguji' ? 'on' : ''}
                onClick={() => setRoleTab('penguji')}
              >
                Penguji ({countRole('penguji')})
              </button>
              <button
                className={roleTab === 'mahasantri' ? 'on' : ''}
                onClick={() => setRoleTab('mahasantri')}
              >
                Mahasantri ({countRole('mahasantri')})
              </button>
            </div>

            <div className="seg">
              <button
                className={campusTab === 'all' ? 'on' : ''}
                onClick={() => setCampusTab('all')}
              >
                Semua Kampus
              </button>
              <button
                className={campusTab === 'Ahmad Yani' ? 'on' : ''}
                onClick={() => setCampusTab('Ahmad Yani')}
              >
                Ahmad Yani
              </button>
              <button
                className={campusTab === 'Gunung Anyar' ? 'on' : ''}
                onClick={() => setCampusTab('Gunung Anyar')}
              >
                Gunung Anyar
              </button>
            </div>
          </div>

          <div className="search wide">
            <Icon name="search" size={16} />
            <input
              placeholder="Cari berdasarkan nama, email, atau kelas binaan..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {q && (
              <button
                type="button"
                className="icon-btn"
                onClick={() => setQ('')}
                style={{ border: 'none', background: 'none' }}
              >
                <Icon name="close" size={14} />
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <Empty text="Tidak ada akun yang sesuai dengan filter pencarian." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>NAMA &amp; EMAIL</th>
                  <th>PERAN</th>
                  <th>LOKASI KAMPUS</th>
                  <th>KELAS / ASRAMA</th>
                  <th>STATUS</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => {
                  const isSelf = a.id === session?.id
                  const campus = a.campus || 'Ahmad Yani'
                  return (
                    <tr key={a.id}>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <strong style={{ fontSize: '0.95rem' }}>
                            {a.name}
                            {isSelf && (
                              <span
                                style={{
                                  marginLeft: 6,
                                  fontSize: '0.72rem',
                                  color: '#135438',
                                  background: '#e8f5ed',
                                  padding: '1px 6px',
                                  borderRadius: 4,
                                }}
                              >
                                Anda
                              </span>
                            )}
                          </strong>
                          <span style={{ fontSize: '0.8rem', color: '#687b70' }}>{a.email}</span>
                        </div>
                      </td>
                      <td>
                        <StatusBadge tone={roleBadgeTone(a.role)}>
                          {ROLE_LABEL[a.role]}
                        </StatusBadge>
                      </td>
                      <td>
                        <span
                          className="badge"
                          style={{
                            background: campus === 'Ahmad Yani' ? '#e8f5ed' : '#e0f2fe',
                            color: campus === 'Ahmad Yani' ? '#135438' : '#0369a1',
                            fontWeight: 600,
                            fontSize: '0.78rem',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            display: 'inline-block',
                          }}
                        >
                          Kampus {campus}
                        </span>
                      </td>
                      <td>
                        {a.role === 'musyrifah' ? (
                          <div style={{ fontSize: '0.82rem', color: '#135438', fontWeight: 600 }}>
                            {a.className || 'Terjadwal: Kelas Tahsin'}
                          </div>
                        ) : a.role === 'mahasantri' ? (
                          <div style={{ fontSize: '0.82rem', color: '#4a5b51' }}>
                            {a.className || 'Gedung Al-Ghazali'}
                          </div>
                        ) : (
                          <span style={{ color: '#888', fontSize: '0.85rem' }}>—</span>
                        )}
                      </td>
                      <td>
                        <StatusBadge tone="success">Aktif</StatusBadge>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                          <Button kind="secondary" onClick={() => openEdit(a)}>
                            Edit
                          </Button>
                          <Button
                            kind="danger"
                            disabled={isSelf}
                            onClick={() => setDelTarget(a)}
                          >
                            Hapus
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* MODAL TAMBAH AKUN */}
      {addModal && (
        <Modal
          title="Tambah Akun Pengguna Baru"
          wide
          onClose={() => setAddModal(false)}
          footer={
            <>
              <Button kind="secondary" onClick={() => setAddModal(false)}>
                Batal
              </Button>
              <Button onClick={submitAdd} icon="check">
                Simpan Akun
              </Button>
            </>
          }
        >
          <div className="form-grid">
            <Field label="NAMA LENGKAP *" error={errAdd.name}>
              <input
                value={fAdd.name}
                onChange={(e) => {
                  setFAdd({ ...fAdd, name: e.target.value })
                  setErrAdd({ ...errAdd, name: '' })
                }}
                placeholder="Contoh: Ustdzh. Fatimah Zahra, S.Ag"
              />
            </Field>

            <Field label="PERAN PENGGUNA *">
              <select
                value={fAdd.role}
                onChange={(e) => setFAdd({ ...fAdd, role: e.target.value as Role })}
              >
                <option value="musyrifah">Musyrifah (Pembina Asrama)</option>
                <option value="penguji">Penguji Ujian</option>
                <option value="admin">Administrator Sistem</option>
                <option value="mahasantri">Mahasantri</option>
              </select>
            </Field>

            <Field label="EMAIL RESMI / LOGIN *" error={errAdd.email}>
              <input
                type="email"
                value={fAdd.email}
                onChange={(e) => {
                  setFAdd({ ...fAdd, email: e.target.value })
                  setErrAdd({ ...errAdd, email: '' })
                }}
                placeholder="email@uinsa.ac.id"
              />
            </Field>

            <Field label="KATA SANDI AWAL *" error={errAdd.password} hint="Minimal 8 karakter">
              <input
                type="password"
                value={fAdd.password}
                onChange={(e) => {
                  setFAdd({ ...fAdd, password: e.target.value })
                  setErrAdd({ ...errAdd, password: '' })
                }}
                placeholder="Minimal 8 karakter"
              />
            </Field>

            <Field label="LOKASI KAMPUS *">
              <select
                value={fAdd.campus}
                onChange={(e) => setFAdd({ ...fAdd, campus: e.target.value as Campus })}
              >
                {CAMPUSES.map((c) => (
                  <option key={c} value={c}>
                    Kampus {c}
                  </option>
                ))}
              </select>
            </Field>

            {fAdd.role === 'musyrifah' ? (
              <Field
                label="JADWAL KELAS / BINAAN"
                hint="Jadwal kelas atau halaqah yang diampu musyrifah"
              >
                <input
                  value={fAdd.className}
                  onChange={(e) => setFAdd({ ...fAdd, className: e.target.value })}
                  placeholder="Contoh: Kelas Tahsin Ba'da Shubuh A"
                />
              </Field>
            ) : fAdd.role === 'mahasantri' ? (
              <Field label="GEDUNG / KAMAR ASRAMA" hint="Penempatan gedung & kamar">
                <input
                  value={fAdd.className}
                  onChange={(e) => setFAdd({ ...fAdd, className: e.target.value })}
                  placeholder="Contoh: Gedung Al-Ghazali Lt. 2 / Kamar 204"
                />
              </Field>
            ) : null}
          </div>
        </Modal>
      )}

      {/* MODAL EDIT AKUN */}
      {editTarget && (
        <Modal
          title={`Edit Akun — ${editTarget.name}`}
          wide
          onClose={() => setEditTarget(null)}
          footer={
            <>
              <Button kind="secondary" onClick={() => setEditTarget(null)}>
                Batal
              </Button>
              <Button onClick={submitEdit} icon="check">
                Simpan Perubahan
              </Button>
            </>
          }
        >
          <div className="form-grid">
            <Field label="NAMA LENGKAP *" error={errEdit.name}>
              <input
                value={fEdit.name}
                onChange={(e) => {
                  setFEdit({ ...fEdit, name: e.target.value })
                  setErrEdit({ ...errEdit, name: '' })
                }}
              />
            </Field>

            <Field label="PERAN PENGGUNA *">
              <select
                value={fEdit.role}
                onChange={(e) => setFEdit({ ...fEdit, role: e.target.value as Role })}
              >
                <option value="musyrifah">Musyrifah (Pembina Asrama)</option>
                <option value="penguji">Penguji Ujian</option>
                <option value="admin">Administrator Sistem</option>
                <option value="mahasantri">Mahasantri</option>
              </select>
            </Field>

            <Field label="EMAIL *" error={errEdit.email}>
              <input
                type="email"
                value={fEdit.email}
                onChange={(e) => {
                  setFEdit({ ...fEdit, email: e.target.value })
                  setErrEdit({ ...errEdit, email: '' })
                }}
              />
            </Field>

            <Field label="LOKASI KAMPUS *">
              <select
                value={fEdit.campus}
                onChange={(e) => setFEdit({ ...fEdit, campus: e.target.value as Campus })}
              >
                {CAMPUSES.map((c) => (
                  <option key={c} value={c}>
                    Kampus {c}
                  </option>
                ))}
              </select>
            </Field>

            {fEdit.role === 'musyrifah' ? (
              <Field
                label="JADWAL KELAS / BINAAN"
                hint="Jadwal kelas atau halaqah yang diampu musyrifah"
              >
                <input
                  value={fEdit.className}
                  onChange={(e) => setFEdit({ ...fEdit, className: e.target.value })}
                  placeholder="Contoh: Kelas Tahsin Ba'da Shubuh A"
                />
              </Field>
            ) : fEdit.role === 'mahasantri' ? (
              <Field label="GEDUNG / KAMAR ASRAMA" hint="Penempatan gedung & kamar">
                <input
                  value={fEdit.className}
                  onChange={(e) => setFEdit({ ...fEdit, className: e.target.value })}
                  placeholder="Contoh: Gedung Al-Ghazali Lt. 2 / Kamar 204"
                />
              </Field>
            ) : null}

            <Field
              label="RESET KATA SANDI (OPSIONAL)"
              error={errEdit.newPassword}
              hint="Kosongkan jika tidak ingin mengubah kata sandi"
            >
              <input
                type="password"
                value={fEdit.newPassword}
                onChange={(e) => {
                  setFEdit({ ...fEdit, newPassword: e.target.value })
                  setErrEdit({ ...errEdit, newPassword: '' })
                }}
                placeholder="Masukkan kata sandi baru (min 8 karakter)"
              />
            </Field>
          </div>
        </Modal>
      )}

      {/* MODAL HAPUS AKUN */}
      {delTarget && (
        <Modal
          title="Konfirmasi Hapus Akun"
          onClose={() => setDelTarget(null)}
          footer={
            <>
              <Button kind="secondary" onClick={() => setDelTarget(null)}>
                Batal
              </Button>
              <Button kind="danger" onClick={submitDelete}>
                Ya, Hapus Akun
              </Button>
            </>
          }
        >
          <p className="muted-p">
            Apakah Anda yakin ingin menghapus akun <strong>{delTarget.name}</strong> (
            {delTarget.email}) dengan peran <strong>{ROLE_LABEL[delTarget.role]}</strong>? Tindakan
            ini tidak dapat dibatalkan.
          </p>
        </Modal>
      )}
    </AdminShell>
  )
}
