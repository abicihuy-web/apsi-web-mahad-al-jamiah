'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { LineChart, ProgressBar, Ring } from './charts'
import { HafalanDetailBody } from './hafalan'
import { ResultBadge, SyahadahCard } from './exam'
import { TrackRecordBody } from './report'
import {
  Button,
  EmptyState,
  Field,
  Icon,
  Logo,
  Modal,
  StatusBadge,
  copyText,
  initialsOf,
  useToast,
  type IconName,
} from './ui'
import { JUZ_FILTER } from './quran'
import {
  accountName,
  catOf,
  fmtDate,
  fmtDateTime,
  fmtVA,
  hafalanProgress,
  isCheckedIn,
  regOfAccount,
  resultOf,
  rupiah,
  statusTone,
  surahStats,
  todayISO,
  uid,
  useApp,
  type ExamResult,
  type RouteName,
} from './store'

const NAV: { icon: IconName; label: string; to: RouteName; match: RouteName[] }[] = [
  { icon: 'home', label: 'Beranda', to: 'dashboard', match: ['dashboard'] },
  { icon: 'book', label: 'Hafalan', to: 'mhsHafalan', match: ['mhsHafalan', 'mhsHafalanDetail'] },
  {
    icon: 'exam',
    label: 'Ujian & Syahadah',
    to: 'mhsUjian',
    match: ['mhsUjian', 'mhsRiwayat', 'mhsHasil', 'mhsSyahadah'],
  },
  { icon: 'chart', label: 'Nilai & Rapor', to: 'mhsNilai', match: ['mhsNilai', 'mhsTrack'] },
  { icon: 'calendar', label: 'Jadwal Kegiatan', to: 'mhsJadwal', match: ['mhsJadwal'] },
  { icon: 'user', label: 'Profil Saya', to: 'mhsProfil', match: ['mhsProfil'] },
]

function useMe() {
  const { data, session } = useApp()
  const reg = regOfAccount(data, session)
  return { reg, active: !!reg && isCheckedIn(data, reg.id) }
}

function MhsShell({
  children,
  title = 'Beranda',
  crumb,
  back,
  actions,
}: {
  children: ReactNode
  title?: string
  crumb?: string
  back?: RouteName
  actions?: ReactNode
}) {
  const { route, go, logout, session } = useApp()
  const cur = route.name
  const initials =
    (session?.name ?? 'M')
      .replace(/[^A-Za-z ]/g, '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((x) => x[0])
      .join('')
      .toUpperCase() || 'M'

  return (
    <div className="admin-layout">
      <aside className="sidebar">
        <Logo onClick={() => go('home')} />
        <div className="admin-label">PANEL MAHASANTRI</div>
        <nav className="side-nav">
          {NAV.map((n) => {
            const active = n.match.includes(cur)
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
            <strong>{session?.name ?? 'Mahasantri'}</strong>
            <small>Mahasantri</small>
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
              {back && (
                <button className="back-link" onClick={() => go(back)}>
                  ← Kembali
                </button>
              )}
              <span>Mahasantri</span>
              <span>/</span>
              <span>{crumb || title}</span>
            </div>
            <h1>{title}</h1>
          </div>
          {actions && <div className="header-actions">{actions}</div>}
        </header>
        {children}
      </main>
    </div>
  )
}

function Locked() {
  const { go } = useApp()
  const { reg } = useMe()
  return (
    <div className="m-card">
      <EmptyState
        icon="lockk"
        text={
          reg
            ? 'Fitur ini tersedia setelah pembayaran terverifikasi dan Anda melakukan Check-In sebagai mahasantri aktif.'
            : 'Anda belum terhubung dengan data pendaftaran. Daftar terlebih dahulu menggunakan NIK yang sama dengan akun Anda.'
        }
        action={
          <Button
            icon="arrow"
            onClick={() => go(reg ? { name: 'status', id: reg.id } : 'register')}
          >
            {reg ? 'Lihat Status Pendaftaran' : 'Daftar Sekarang'}
          </Button>
        }
      />
    </div>
  )
}

// ================= 20 Beranda =================
export function MhsHome() {
  const { data, session, go } = useApp()
  const toast = useToast()
  const { reg, active } = useMe()
  const open = data.waves.some((w) => w.status === 'Aktif')
  const name = reg?.name ?? session?.name ?? 'Mahasantri'
  const today =
    reg && active
      ? data.activities.filter((a) => a.date === todayISO() && a.participants.includes(reg.id))
      : []
  const shortcuts: [IconName, string, RouteName][] = [
    ['book', 'Hafalan', 'mhsHafalan'],
    ['exam', 'Ujian & Syahadah', 'mhsUjian'],
    ['award', 'Nilai & Rapor', 'mhsNilai'],
    ['calendar', 'Jadwal Kegiatan', 'mhsJadwal'],
  ]
  return (
    <MhsShell title="Beranda Mahasantri" crumb="Beranda">
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontFamily: 'Fraunces', fontSize: 24, margin: '0 0 4px', color: 'var(--green-900)' }}>
          Assalamu&apos;alaikum, <em>{name}</em>
        </h2>
        <span style={{ fontSize: 13, color: 'var(--muted)' }}>
          Selamat datang di Portal Mahasantri Ma&apos;had Al-Jami&apos;ah UIN Sunan Ampel
        </span>
      </div>
      <div className="mhs-grid" style={reg && reg.status === 'Terverifikasi' ? { gridTemplateColumns: '1fr' } : undefined}>
        {(!reg || reg.status !== 'Terverifikasi') && (
        <section className="m-card">
          <span className="overline">STATUS PENDAFTARAN</span>
          {reg ? (
            <>
              <div className="status-head" style={{ marginTop: 8 }}>
                <div>
                  <strong style={{ fontSize: 17 }}>{reg.regNo}</strong>
                  <small style={{ display: 'block', color: '#667a70' }}>
                    Mahasantri {catOf(reg)}
                  </small>
                </div>
                <StatusBadge tone={statusTone(reg.status)}>{reg.status}</StatusBadge>
              </div>
              <div className="va-public" style={{ marginBottom: 12 }}>
                <div>
                  <small>NOMOR VIRTUAL ACCOUNT</small>
                  <strong style={{ fontSize: 16 }}>{fmtVA(reg.va)}</strong>
                </div>
                <button
                  onClick={async () =>
                    toast((await copyText(reg.va)) ? 'Nomor VA disalin.' : 'Gagal menyalin.')
                  }
                >
                  <Icon name="copy" size={17} />
                  Salin
                </button>
              </div>
              <div className="cost-line">
                <span>Nominal</span>
                <strong>{rupiah(data.settings.fee)}</strong>
              </div>
              <div className="cost-line">
                <span>Batas bayar</span>
                <strong>{fmtDateTime(reg.deadline)}</strong>
              </div>
              <Button
                className="full"
                icon="arrow"
                onClick={() => go({ name: 'status', id: reg.id })}
              >
                {reg.status === 'Menunggu Pembayaran'
                  ? 'Unggah Bukti Pembayaran'
                  : 'Lihat Status Pendaftaran'}
              </Button>
            </>
          ) : (
            <>
              <p className="muted-p" style={{ marginTop: 8 }}>
                Anda belum memiliki pendaftaran yang terhubung dengan akun ini.
              </p>
              <Button className="full" icon="arrow" disabled={!open} onClick={() => go('register')}>
                Daftar Sekarang
              </Button>
              {!open && <small className="muted-p">Pendaftaran belum dibuka.</small>}
            </>
          )}
        </section>
        )}
        <section className="m-card">
          <span className="overline">KEGIATAN HARI INI</span>
          {today.length === 0 ? (
            <EmptyState
              icon="event"
              text={
                active
                  ? 'Tidak ada kegiatan hari ini.'
                  : 'Kegiatan tampil setelah Anda menjadi mahasantri aktif.'
              }
            />
          ) : (
            today.map((a) => (
              <div key={a.id} className="today-row">
                <div>
                  <strong>{a.name}</strong>
                  <small>
                    {a.time} WIB • {a.place}
                  </small>
                </div>
                <StatusBadge tone={a.type === 'Mentoring' ? 'success' : 'info'}>
                  {a.type}
                </StatusBadge>
              </div>
            ))
          )}
        </section>
      </div>
      <div className="shortcut-grid">
        {shortcuts.map(([ic, l, to]) => (
          <button key={l} className="shortcut" onClick={() => go(to)}>
            <span>
              <Icon name={ic} size={24} />
            </span>
            {l}
          </button>
        ))}
      </div>
    </MhsShell>
  )
}

// ================= 21 Hafalan =================
export function MhsHafalan() {
  const { data, go } = useApp()
  const { reg, active } = useMe()
  if (!reg || !active)
    return (
      <MhsShell title="Hafalan">
        <Locked />
      </MhsShell>
    )
  const p = hafalanProgress(data, reg.id)
  const st = surahStats(data, reg.id)
  const last = data.setoran
    .filter((x) => x.regId === reg.id)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3)
  return (
    <MhsShell title="Hafalan">
      <section className="m-card">
        <span className="overline">PROGRES HAFALAN</span>
        <div className="prog-body" style={{ marginTop: 10 }}>
          <Ring pct={p?.pct ?? 0}>{p ? <strong>{p.pct}%</strong> : <strong>—</strong>}</Ring>
          <div className="prog-nums">
            <div>
              <strong>{st.reduce((a, s) => a + s.covered, 0)}</strong>
              <small>ayat dihafal</small>
            </div>
            <div>
              <strong>{st.filter((s) => s.pct === 100).length}</strong>
              <small>surah selesai</small>
            </div>
            <div>
              <strong>{st.filter((s) => s.status === 'Perlu Murajaah').length}</strong>
              <small>perlu murajaah</small>
            </div>
          </div>
        </div>
        <small className="muted-p">
          Target: {data.targets[reg.id] || 'Juz 30 (Belum diatur)'}
        </small>
      </section>
      <section className="m-card">
        <div className="card-heading">
          <div>
            <span className="overline">DAFTAR JUZ</span>
            <h2>Juz dan Surah</h2>
          </div>
        </div>
        {Object.entries(JUZ_FILTER)
          .filter(([k]) => k !== 'Semua')
          .map(([juz, [lo, hi]]) => {
            const part = st.filter((s) => s.n >= lo && s.n <= hi)
            const tot = part.reduce((a, s) => a + s.total, 0),
              cov = part.reduce((a, s) => a + s.covered, 0)
            const pct = tot ? Math.round((cov / tot) * 100) : 0
            return (
              <div key={juz} className="juz-row">
                <div>
                  <strong>{juz}</strong>
                  <small>
                    {part.filter((s) => s.pct === 100).length}/{part.length} surah selesai
                  </small>
                  <div className="pcell">
                    <ProgressBar pct={pct} />
                    <small>{pct}%</small>
                  </div>
                </div>
                <Button
                  kind="secondary"
                  onClick={() =>
                    go({ name: 'mhsHafalanDetail', state: { juz }, from: { name: 'mhsHafalan' } })
                  }
                >
                  Lihat Detail
                </Button>
              </div>
            )
          })}
      </section>
      <section className="m-card">
        <span className="overline">SETORAN TERAKHIR</span>
        {last.length === 0 ? (
          <EmptyState icon="book" text="Belum ada setoran." />
        ) : (
          last.map((h) => (
            <div key={h.id} className="today-row">
              <div>
                <strong>
                  {st[h.surah - 1].name} : {h.from}–{h.to}
                </strong>
                <small>
                  {fmtDate(h.date)} • {h.listener}
                </small>
              </div>
              <StatusBadge tone={h.quality === 'Lancar' ? 'success' : 'warning'}>
                {h.quality}
              </StatusBadge>
            </div>
          ))
        )}
      </section>
    </MhsShell>
  )
}

export function MhsHafalanDetail() {
  const { route } = useApp()
  const { reg, active } = useMe()
  return (
    <MhsShell title="Detail Hafalan" back="mhsHafalan">
      {reg && active ? (
        <HafalanDetailBody reg={reg} staff={false} initialJuz={route.state?.juz} />
      ) : (
        <Locked />
      )}
    </MhsShell>
  )
}

// ================= 22 Ujian =================
function Countdown({ date }: { date: string }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])
  const [y, m, d] = date.split('-').map(Number)
  const diff = new Date(y, m - 1, d).getTime() - now
  if (diff <= 0)
    return (
      <div className="cd today">
        <strong>Hari ini</strong>
        <small>jadwal ujian Anda</small>
      </div>
    )
  const days = Math.floor(diff / 864e5),
    hrs = Math.floor((diff % 864e5) / 36e5),
    min = Math.floor((diff % 36e5) / 6e4)
  return (
    <div className="cd">
      {[
        [days, 'hari'],
        [hrs, 'jam'],
        [min, 'menit'],
      ].map(([v, l]) => (
        <div key={l as string}>
          <strong>{v}</strong>
          <small>{l}</small>
        </div>
      ))}
    </div>
  )
}

export function MhsUjian() {
  const { data, update, go } = useApp()
  const toast = useToast()
  const { reg, active } = useMe()
  if (!reg || !active)
    return (
      <MhsShell title="Ujian">
        <Locked />
      </MhsShell>
    )
  const next = data.exams
    .filter(
      (e) =>
        e.participants.includes(reg.id) && e.date >= todayISO() && !resultOf(data, e.id, reg.id),
    )
    .sort((a, b) => (a.date + a.session).localeCompare(b.date + b.session))[0]

  const availableExams = data.exams.filter(
    (e) => !e.participants.includes(reg.id) && e.date >= todayISO(),
  )

  return (
    <MhsShell title="Ujian">
      <section className="m-card">
        <span className="overline">UJIAN BERIKUTNYA</span>
        {next ? (
          <>
            <h2 className="m-h2">{next.kind}</h2>
            <Countdown date={next.date} />
            <div className="cost-line">
              <span>Tanggal & sesi</span>
              <strong>
                {fmtDate(next.date)} • {next.session}
              </strong>
            </div>
            <div className="cost-line">
              <span>Lokasi</span>
              <strong>{next.place || 'Aula Ma\'had Al-Jami\'ah'}</strong>
            </div>
            <div className="cost-line">
              <span>Materi</span>
              <strong>{next.material || 'Juz 30 (Surah An-Naba\' s.d. An-Nas)'}</strong>
            </div>
            <div className="cost-line">
              <span>Penguji</span>
              <strong>{accountName(data, next.examinerId)}</strong>
            </div>
            <div className="cost-line">
              <span>Kehadiran</span>
              <strong>{next.attendance?.[reg.id] ?? 'Belum dicatat'}</strong>
            </div>
          </>
        ) : (
          <div>
            <EmptyState icon="exam" text="Belum ada jadwal ujian aktif untuk Anda." />
            {availableExams.length > 0 && (
              <div style={{ marginTop: 20 }}>
                <span className="overline">PENDAFTARAN UJIAN TAHFIDZ TERSEDIA</span>
                {availableExams.map((ex) => {
                  const left = ex.quota !== null ? ex.quota - ex.participants.length : null
                  const full = left !== null && left <= 0
                  return (
                    <div
                      key={ex.id}
                      className="m-card"
                      style={{ marginTop: 12, background: '#f5faf7', border: '1px solid #b8d3c0' }}
                    >
                      <strong style={{ fontSize: 16 }}>{ex.kind}</strong>
                      <p style={{ margin: '4px 0 10px', fontSize: 13, color: '#4d6358' }}>
                        {fmtDate(ex.date)} • {ex.session} • {ex.place || 'Aula Ma\'had Al-Jami\'ah'}
                      </p>
                      <div className="cost-line" style={{ marginBottom: 12 }}>
                        <span>Sisa Kuota</span>
                        <strong>{full ? 'Penuh' : left !== null ? `${left} kursi` : 'Tersedia'}</strong>
                      </div>
                      <Button
                        className="full"
                        disabled={full}
                        onClick={() => {
                          update((d) => ({
                            ...d,
                            exams: d.exams.map((x) =>
                              x.id === ex.id
                                ? { ...x, participants: [...x.participants, reg.id] }
                                : x,
                            ),
                          }))
                          toast('Berhasil mendaftar Ujian Terbuka Tahfidz!')
                        }}
                      >
                        {full ? 'Kuota Penuh' : 'Daftar Ujian Ini'}
                      </Button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </section>
      <Button className="full lg" kind="secondary" icon="arrow" onClick={() => go('mhsRiwayat')}>
        Riwayat Ujian
      </Button>
    </MhsShell>
  )
}

export function MhsRiwayat() {
  const { data, go } = useApp()
  const { reg, active } = useMe()
  const rows =
    reg && active
      ? data.exams
          .filter(
            (e) =>
              e.participants.includes(reg.id) &&
              (e.date <= todayISO() || resultOf(data, e.id, reg.id)),
          )
          .sort((a, b) => b.date.localeCompare(a.date))
      : []
  return (
    <MhsShell title="Riwayat Ujian" back="mhsUjian">
      {!reg || !active ? (
        <Locked />
      ) : rows.length === 0 ? (
        <div className="m-card">
          <EmptyState icon="exam" text="Belum ada riwayat ujian." />
        </div>
      ) : (
        rows.map((e) => {
          const res = resultOf(data, e.id, reg.id)
          return (
            <section key={e.id} className="m-card exam-card">
              <div className="sc-top">
                <div>
                  <strong>{e.kind}</strong>
                  <small>
                    {fmtDate(e.date)} • {e.session}
                  </small>
                </div>
                <ResultBadge r={res} />
              </div>
              <div className="cost-line">
                <span>Nilai</span>
                <strong>{res ? res.total : '—'}</strong>
              </div>
              {res?.passed && (
                <Button
                  className="full"
                  icon="award"
                  disabled={!res.syahadahNo}
                  onClick={() =>
                    go({ name: 'mhsSyahadah', id: res.id, from: { name: 'mhsRiwayat' } })
                  }
                >
                  {res.syahadahNo ? 'Lihat Syahadah' : 'Syahadah Belum Terbit'}
                </Button>
              )}
              {res && !res.passed && (
                <Button
                  className="full"
                  kind="secondary"
                  onClick={() => go({ name: 'mhsHasil', id: res.id, from: { name: 'mhsRiwayat' } })}
                >
                  Lihat Hasil
                </Button>
              )}
            </section>
          )
        })
      )}
    </MhsShell>
  )
}

export function MhsHasil() {
  const { data, route, update, go } = useApp()
  const toast = useToast()
  const { reg } = useMe()
  const res = data.results.find((r) => r.id === route.id && r.regId === reg?.id)
  const ex = res && data.exams.find((e) => e.id === res.examId)
  if (!res || !ex || !reg)
    return (
      <MhsShell title="Hasil Ujian" back="mhsRiwayat">
        <div className="m-card">
          <EmptyState text="Hasil tidak ditemukan." />
        </div>
      </MhsShell>
    )
  const retake = data.exams
    .filter(
      (e) =>
        e.kind === ex.kind &&
        e.date > todayISO() &&
        !e.participants.includes(reg.id) &&
        (e.quota === null || e.participants.length < e.quota),
    )
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  return (
    <MhsShell title="Hasil Ujian" back="mhsRiwayat">
      <section className={`m-card result-card ${res.passed ? 'ok' : 'soft'}`}>
        <StatusBadge tone={res.passed ? 'success' : 'warning'}>
          {res.passed ? 'Lulus' : 'Belum Lulus'}
        </StatusBadge>
        <h2 className="m-h2">{ex.kind}</h2>
        <small>
          {fmtDate(ex.date)} • {ex.session}
        </small>
        {!res.passed && (
          <p className="muted-p" style={{ marginTop: 10 }}>
            Terima kasih telah mengikuti ujian. Hasil ini belum memenuhi syarat kelulusan, dan Anda
            masih dapat mencoba kembali. Tetap semangat.
          </p>
        )}
        <div className="total-box">
          <span>TOTAL NILAI</span>
          <strong>{res.total}</strong>
        </div>
      </section>
      <section className="m-card">
        <span className="overline">NILAI PER KRITERIA</span>
        {data.settings.criteria.map((c, i) => (
          <div key={i} className="cost-line">
            <span>
              {c.name} <small>({c.weight}%)</small>
            </span>
            <strong>{res.scores[i]}</strong>
          </div>
        ))}
      </section>
      <section className="m-card">
        <span className="overline">CATATAN PENGUJI</span>
        <p className="muted-p" style={{ marginTop: 8 }}>
          {res.note || 'Tidak ada catatan.'}
        </p>
      </section>
      {res.passed ? (
        <Button
          className="full lg"
          icon="award"
          disabled={!res.syahadahNo}
          onClick={() => go({ name: 'mhsSyahadah', id: res.id, from: route })}
        >
          {res.syahadahNo ? 'Lihat Syahadah' : 'Syahadah Belum Terbit'}
        </Button>
      ) : (
        <section className="m-card">
          <span className="overline">UJIAN ULANG</span>
          <p className="muted-p" style={{ marginTop: 8 }}>
            {retake ? (
              <>
                Jadwal terdekat:{' '}
                <strong>
                  {fmtDate(retake.date)} • {retake.session}
                </strong>
                .
              </>
            ) : (
              'Belum ada jadwal ujian ulang. Silakan koordinasi dengan pengurus atau musyrifah.'
            )}
          </p>
          <Button
            className="full"
            disabled={!retake}
            onClick={() => {
              update((d) => ({
                ...d,
                exams: d.exams.map((e) =>
                  e.id === retake!.id ? { ...e, participants: [...e.participants, reg.id] } : e,
                ),
              }))
              toast('Anda terdaftar pada ujian ulang.')
              go('mhsUjian')
            }}
          >
            Daftar Ujian Ulang
          </Button>
        </section>
      )}
    </MhsShell>
  )
}

export function MhsSyahadah() {
  const { data, route } = useApp()
  const { reg } = useMe()
  const res = data.results.find((r) => r.id === route.id && r.regId === reg?.id && r.passed)
  return (
    <MhsShell title="Syahadah" back="mhsRiwayat">
      {res ? (
        <div className="m-card">
          <SyahadahCard res={res} r={reg} exam={data.exams.find((e) => e.id === res.examId)} />
          <Button
            className="full"
            kind="secondary"
            icon="download"
            disabled={!res.syahadahNo}
            onClick={() => window.print()}
          >
            Unduh PDF
          </Button>
        </div>
      ) : (
        <div className="m-card">
          <EmptyState text="Syahadah tidak ditemukan." />
        </div>
      )}
    </MhsShell>
  )
}

// ================= 23 Nilai =================
export function MhsNilai() {
  const { data, go } = useApp()
  const { reg, active } = useMe()
  if (!reg || !active)
    return (
      <MhsShell title="Nilai">
        <Locked />
      </MhsShell>
    )
  const mine: ExamResult[] = data.results
    .filter((r) => r.regId === reg.id)
    .sort((a, b) => a.at.localeCompare(b.at))
  const avg = mine.length
    ? Math.round((mine.reduce((a, r) => a + r.total, 0) / mine.length) * 10) / 10
    : null
  return (
    <MhsShell title="Nilai">
      {mine.length === 0 ? (
        <div className="m-card">
          <EmptyState icon="chart" text="Belum ada nilai ujian." />
        </div>
      ) : (
        <>
          <section className="m-card">
            <span className="overline">RATA-RATA NILAI</span>
            <div className="prog-body" style={{ marginTop: 10 }}>
              <Ring pct={Math.round(avg ?? 0)} color="#3B3A78">
                <strong>{avg}</strong>
              </Ring>
              <div className="prog-nums">
                <div>
                  <strong>{mine.length}</strong>
                  <small>ujian diikuti</small>
                </div>
                <div>
                  <strong>{mine.filter((r) => r.passed).length}</strong>
                  <small>lulus</small>
                </div>
              </div>
            </div>
          </section>
          <section className="m-card">
            <span className="overline">NILAI PER KOMPONEN</span>
            {data.settings.criteria.map((c, i) => {
              const v =
                Math.round((mine.reduce((a, r) => a + (r.scores[i] ?? 0), 0) / mine.length) * 10) /
                10
              return (
                <div key={i} className="comp-row">
                  <div className="cost-line" style={{ margin: 0 }}>
                    <span>{c.name}</span>
                    <strong>{v}</strong>
                  </div>
                  <ProgressBar pct={Math.min(100, v)} color="#3B3A78" />
                </div>
              )
            })}
          </section>
          <section className="m-card">
            <span className="overline">TREN NILAI</span>
            <LineChart
              data={mine.map((r) => ({ label: fmtDate(r.at).slice(0, 6), value: r.total }))}
            />
          </section>
        </>
      )}
      <Button className="full lg" kind="secondary" icon="arrow" onClick={() => go('mhsTrack')}>
        Track Record Satu Tahun
      </Button>
    </MhsShell>
  )
}

export function MhsTrack() {
  const { reg, active } = useMe()
  return (
    <MhsShell title="Track Record" back="mhsNilai">
      {reg && active ? <TrackRecordBody reg={reg} /> : <Locked />}
    </MhsShell>
  )
}

// ================= Jadwal & Profil =================
export function MhsJadwal() {
  const { data } = useApp()
  const { reg, active } = useMe()
  const t = todayISO()
  const items =
    reg && active
      ? [
          ...data.activities
            .filter((a) => a.participants.includes(reg.id) && a.date >= t)
            .map((a) => ({
              id: a.id,
              date: a.date,
              time: a.time,
              title: a.name,
              sub: a.place,
              badge: a.type,
            })),
          ...data.exams
            .filter((e) => e.participants.includes(reg.id) && e.date >= t)
            .map((e) => ({
              id: e.id,
              date: e.date,
              time: e.session,
              title: e.kind,
              sub: e.place || 'Aula Ma\'had Al-Jami\'ah',
              badge: 'Ujian',
            })),
        ].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      : []
  return (
    <MhsShell title="Jadwal" back="dashboard">
      {!reg || !active ? (
        <Locked />
      ) : items.length === 0 ? (
        <div className="m-card">
          <EmptyState icon="calendar" text="Tidak ada jadwal mendatang." />
        </div>
      ) : (
        items.map((i) => (
          <div key={i.id} className="m-card today-row">
            <div>
              <strong>{i.title}</strong>
              <small>
                {fmtDate(i.date)} • {i.time} • {i.sub}
              </small>
            </div>
            <StatusBadge
              tone={i.badge === 'Ujian' ? 'warning' : i.badge === 'Mentoring' ? 'success' : 'info'}
            >
              {i.badge}
            </StatusBadge>
          </div>
        ))
      )}
    </MhsShell>
  )
}

export function MhsProfil() {
  const { data, session, logout, changePassword } = useApp()
  const toast = useToast()
  const { reg } = useMe()
  const acc = data.accounts.find((a) => a.id === session?.id)
  const [modal, setModal] = useState(false)
  const [f, setF] = useState({ old: '', pw: '', pw2: '' })
  const [e, setE] = useState<Record<string, string>>({})
  const save = async () => {
    const er: Record<string, string> = {}
    if (!f.old) er.old = 'Kata sandi lama wajib diisi.'
    if (f.pw.length < 8) er.pw = 'Minimal 8 karakter.'
    if (f.pw2 !== f.pw) er.pw2 = 'Konfirmasi tidak sama.'
    setE(er)
    if (Object.keys(er).length || !acc) return
    const res = await changePassword(f.old, f.pw)
    if (!res.ok) return setE({ old: res.error ?? 'Gagal memperbarui kata sandi.' })
    toast('Kata sandi diperbarui.')
    setModal(false)
    setF({ old: '', pw: '', pw2: '' })
  }
  return (
    <MhsShell title="Profil">
      <section className="m-card">
        <div className="mhs-card flat">
          <div className="avatar large big">{initialsOf(reg?.name ?? acc?.name ?? 'M')}</div>
          <div className="mhs-info">
            <strong>{reg?.name ?? acc?.name}</strong>
            <span>{acc?.email}</span>
            {reg && <small>{reg.regNo}</small>}
          </div>
        </div>
        <div className="divider" />
        <div className="cost-line">
          <span>NIK</span>
          <strong>{acc?.nik ?? '—'}</strong>
        </div>
        <div className="cost-line">
          <span>Kontak</span>
          <strong>{reg?.contact ?? acc?.phone ?? '—'}</strong>
        </div>
        <div className="cost-line">
          <span>Kategori</span>
          <strong>{reg ? `Mahasantri ${catOf(reg)}` : '—'}</strong>
        </div>
        <div className="cost-line">
          <span>Status</span>
          <strong>{reg ? reg.status : 'Belum mendaftar'}</strong>
        </div>
      </section>
      <Button className="full lg" kind="secondary" icon="lockk" onClick={() => setModal(true)}>
        Ubah Kata Sandi
      </Button>
      <Button className="full lg" kind="danger" icon="logout" onClick={logout}>
        Keluar
      </Button>
      {modal && (
        <Modal
          title="Ubah Kata Sandi"
          onClose={() => setModal(false)}
          footer={
            <>
              <Button kind="secondary" onClick={() => setModal(false)}>
                Batal
              </Button>
              <Button onClick={save}>Simpan</Button>
            </>
          }
        >
          <Field label="KATA SANDI LAMA" error={e.old}>
            <input
              type="password"
              value={f.old}
              onChange={(x) => {
                setF({ ...f, old: x.target.value })
                setE({})
              }}
            />
          </Field>
          <Field label="KATA SANDI BARU" error={e.pw}>
            <input
              type="password"
              value={f.pw}
              onChange={(x) => {
                setF({ ...f, pw: x.target.value })
                setE({})
              }}
            />
          </Field>
          <Field label="KONFIRMASI KATA SANDI BARU" error={e.pw2}>
            <input
              type="password"
              value={f.pw2}
              onChange={(x) => {
                setF({ ...f, pw2: x.target.value })
                setE({})
              }}
            />
          </Field>
        </Modal>
      )}
    </MhsShell>
  )
}

export { uid }
