'use client'
import { useState } from 'react'
import { AdminShell } from './admin'
import { BarChart, LineChart } from './charts'
import { RekapTabs } from './staff'
import {
  Button,
  EmptyState,
  Icon,
  StatCard,
  StatusBadge,
  TableSkeleton,
  csvEscape,
  downloadFile,
  initialsOf,
  useLoading,
} from './ui'
import {
  BLN,
  CATS,
  accountName,
  attendanceOf,
  examAttendanceOf,
  catOf,
  fmtDate,
  hafalanProgress,
  isoToDate,
  surahStats,
  todayISO,
  useApp,
  visibleSantri,
  type Data,
  type Registrant,
} from './store'

type Period = 'all' | 'month' | '3m' | 'year'
const inPeriod = (iso: string, p: Period) => {
  if (p === 'all') return true
  const d = isoToDate(iso),
    n = new Date()
  if (p === 'month') return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear()
  if (p === 'year') return d.getFullYear() === n.getFullYear()
  const from = new Date(n.getFullYear(), n.getMonth() - 2, 1)
  return d >= from && d <= n
}
const avg = (xs: number[]) =>
  xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null

function attIn(d: Data, regId: string, p: Period) {
  const acts = d.activities.filter((a) => a.attendance[regId] && inPeriod(a.date, p))
  return acts.length
    ? Math.round((acts.filter((a) => a.attendance[regId] === 'Hadir').length / acts.length) * 100)
    : null
}

// ================= 6.1 Rekap Admin =================
export function RecapScreen() {
  const { data } = useApp()
  const loading = useLoading()
  const [period, setPeriod] = useState<Period>('all')
  const [cat, setCat] = useState('')
  const santri = visibleSantri(data, null).filter((s) => !cat || catOf(s) === cat)
  const rows = santri.map((s) => {
    const res = data.results.filter((r) => r.regId === s.id && inPeriod(r.at, period))
    return {
      s,
      att: attIn(data, s.id, period),
      prog: hafalanProgress(data, s.id)?.pct ?? null,
      nExam: res.length,
      nPass: res.filter((r) => r.passed).length,
      nilai: avg(res.map((r) => r.total)),
    }
  })
  const allRes = data.results.filter(
    (r) => santri.some((s) => s.id === r.regId) && inPeriod(r.at, period),
  )
  const kAtt = avg(rows.map((r) => r.att).filter((x): x is number => x !== null))
  const kProg = avg(rows.map((r) => r.prog).filter((x): x is number => x !== null))
  const kLulus = allRes.length
    ? Math.round((allRes.filter((r) => r.passed).length / allRes.length) * 100)
    : null
  const year = new Date().getFullYear()
  const attM = BLN.map((l, i) => {
    const acts = data.activities.filter(
      (a) => isoToDate(a.date).getFullYear() === year && isoToDate(a.date).getMonth() === i,
    )
    let rec = 0,
      hd = 0
    acts.forEach((a) =>
      santri.forEach((s) => {
        const v = a.attendance[s.id]
        if (v) {
          rec++
          if (v === 'Hadir') hd++
        }
      }),
    )
    return { label: l, value: rec ? Math.round((hd / rec) * 100) : null }
  })
  const nilaiM = BLN.map((l, i) => {
    const r = allRes.filter(
      (x) => isoToDate(x.at).getFullYear() === year && isoToDate(x.at).getMonth() === i,
    )
    return {
      label: l,
      value: r.length ? Math.round(r.reduce((a, b) => a + b.total, 0) / r.length) : null,
    }
  })
  const exportCsv = () =>
    downloadFile(
      'rekap_admin.csv',
      '\ufeff' +
        [
          'Nama,Kategori,Kehadiran (%),Progres Hafalan (%),Ujian,Lulus,Rata-rata Nilai',
          ...rows.map((r) =>
            [r.s.name, catOf(r.s), r.att ?? '', r.prog ?? '', r.nExam, r.nPass, r.nilai ?? '']
              .map(csvEscape)
              .join(','),
          ),
        ].join('\n'),
    )
  return (
    <AdminShell
      title="Rekap & Ringkasan"
      crumb="Rekap & Track Record"
      actions={<RekapTabs active="recap" />}
    >
      <div className="filter-bar">
        <select
          className="filter-select"
          value={period}
          onChange={(e) => setPeriod(e.target.value as Period)}
          aria-label="Periode"
        >
          <option value="all">Semua periode</option>
          <option value="month">Bulan ini</option>
          <option value="3m">3 bulan terakhir</option>
          <option value="year">Tahun ini</option>
        </select>
        <select
          className="filter-select"
          value={cat}
          onChange={(e) => setCat(e.target.value)}
          aria-label="Kategori"
        >
          <option value="">Semua kategori</option>
          {CATS.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <div style={{ flex: 1 }} />
        <Button kind="secondary" icon="download" onClick={exportCsv} disabled={!rows.length}>
          Ekspor
        </Button>
      </div>
      <div className="kpi-grid">
        <StatCard label="TOTAL MAHASANTRI" value={santri.length} icon="users" />
        <StatCard
          label="RATA-RATA KEHADIRAN"
          value={kAtt === null ? '—' : `${kAtt}%`}
          icon="check"
        />
        <StatCard
          label="RATA-RATA PROGRES HAFALAN"
          value={kProg === null ? '—' : `${kProg}%`}
          icon="book"
        />
        <StatCard
          label="KELULUSAN UJIAN"
          value={kLulus === null ? '—' : `${kLulus}%`}
          icon="award"
        />
      </div>
      <div className="admin-grid" style={{ marginTop: 20 }}>
        <section className="content-card span-6">
          <div className="card-heading">
            <div>
              <span className="overline">{year}</span>
              <h2>Kehadiran per Bulan</h2>
            </div>
          </div>
          <BarChart data={attM} max={100} unit="%" />
        </section>
        <section className="content-card span-6">
          <div className="card-heading">
            <div>
              <span className="overline">{year}</span>
              <h2>Rata-rata Nilai Ujian</h2>
            </div>
          </div>
          <LineChart data={nilaiM} />
        </section>
        <section className="content-card span-12">
          <div className="card-heading">
            <div>
              <span className="overline">TABEL REKAP</span>
              <h2>Rekap per Mahasantri</h2>
            </div>
          </div>
          {loading ? (
            <TableSkeleton cols={6} />
          ) : rows.length === 0 ? (
            <EmptyState icon="chart" text="Belum ada data mahasantri aktif untuk direkap." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>NAMA</th>
                    <th>KATEGORI</th>
                    <th>KEHADIRAN</th>
                    <th>PROGRES HAFALAN</th>
                    <th>UJIAN (LULUS)</th>
                    <th>RATA-RATA NILAI</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.s.id}>
                      <td>
                        <strong>{r.s.name}</strong>
                      </td>
                      <td>{catOf(r.s)}</td>
                      <td>{r.att === null ? '—' : `${r.att}%`}</td>
                      <td>{r.prog === null ? '—' : `${r.prog}%`}</td>
                      <td>{r.nExam ? `${r.nExam} (${r.nPass})` : '—'}</td>
                      <td>{r.nilai ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <small className="muted-p" style={{ display: 'block', marginTop: 10 }}>
            Periode memengaruhi kehadiran dan ujian; progres hafalan bersifat kumulatif.
          </small>
        </section>
      </div>
    </AdminShell>
  )
}

// ================= 6.2 Track Record =================
export function TrackRecordBody({ reg }: { reg: Registrant }) {
  const { data } = useApp()
  const now = new Date()
  const months = Array.from(
    { length: 12 },
    (_, i) => new Date(now.getFullYear(), now.getMonth() - 11 + i, 1),
  )
  const rows = months.map((m) => {
    const y = m.getFullYear(),
      mo = m.getMonth()
    const same = (iso: string) => {
      const d = isoToDate(iso)
      return d.getFullYear() === y && d.getMonth() === mo
    }
    const ayat = data.setoran
      .filter((x) => x.regId === reg.id && same(x.date))
      .reduce((a, x) => a + (x.to - x.from + 1), 0)
    const acts = data.activities.filter((a) => a.attendance[reg.id] && same(a.date))
    const att = acts.length
      ? Math.round(
          (acts.filter((a) => a.attendance[reg.id] === 'Hadir').length / acts.length) * 100,
        )
      : null
    const res = data.results.filter((r) => r.regId === reg.id && same(r.at))
    return {
      label: `${BLN[mo]}${mo === 0 ? ` ${String(y).slice(2)}` : ''}`,
      ayat,
      att,
      nExam: res.length,
      nilai: res.length ? Math.round(res.reduce((a, b) => a + b.total, 0) / res.length) : null,
      lulus: res.filter((r) => r.passed).length,
    }
  })
  const stats = surahStats(data, reg.id)
  const my = data.results.filter((r) => r.regId === reg.id)
  const a = attendanceOf(data, reg.id)
  const ea = examAttendanceOf(data, reg.id)
  const cards: [string, string | number, string][] = [
    ['Surah Selesai', stats.filter((s) => s.pct === 100).length, 'book'],
    ['Total Ayat Dihafal', stats.reduce((x, s) => x + s.covered, 0), 'target'],
    ['Rata-rata Kehadiran', a.pct === null ? '—' : `${a.pct}%`, 'check'],
    ['Hadir Ujian', ea.recorded ? `${ea.hadir}/${ea.recorded}` : '—', 'check'],
    ['Ujian Lulus', my.filter((r) => r.passed).length, 'exam'],
    ['Syahadah Terbit', my.filter((r) => r.syahadahNo).length, 'award'],
  ]
  return (
    <>
      <div className="ach-grid">
        {cards.map(([l, v, ic]) => (
          <div key={l} className="ach">
            <div className="stat-icon">
              <Icon name={ic as 'book'} />
            </div>
            <div>
              <strong>{v}</strong>
              <small>{l}</small>
            </div>
          </div>
        ))}
      </div>
      <section className="content-card tr-card">
        <div className="card-heading">
          <div>
            <span className="overline">12 BULAN TERAKHIR</span>
            <h2>Garis Waktu</h2>
          </div>
        </div>
        <div className="tl-scroll only-desktop">
          <div className="tl-grid">
            <div className="tl-corner" />
            {rows.map((r) => (
              <div key={r.label} className="tl-h">
                {r.label}
              </div>
            ))}
            <div className="tl-l">Hafalan (ayat)</div>
            {rows.map((r) => (
              <div key={r.label} className={`tl-c ${r.ayat ? 'on' : ''}`}>
                {r.ayat || '—'}
              </div>
            ))}
            <div className="tl-l">Kehadiran</div>
            {rows.map((r) => (
              <div key={r.label} className={`tl-c ${r.att !== null ? 'on' : ''}`}>
                {r.att === null ? '—' : `${r.att}%`}
              </div>
            ))}
            <div className="tl-l">Ujian</div>
            {rows.map((r) => (
              <div key={r.label} className={`tl-c ${r.nExam ? 'on' : ''}`}>
                {r.nExam ? `${r.lulus}/${r.nExam}` : '—'}
              </div>
            ))}
            <div className="tl-l">Nilai</div>
            {rows.map((r) => (
              <div key={r.label} className={`tl-c ${r.nilai !== null ? 'on' : ''}`}>
                {r.nilai ?? '—'}
              </div>
            ))}
          </div>
        </div>
        <div className="month-list only-mobile">
          {[...rows].reverse().map((r) => (
            <div key={r.label} className="month-item">
              <strong>{r.label}</strong>
              <div>
                <small>Hafalan</small>
                <b>{r.ayat ? `${r.ayat} ayat` : '—'}</b>
              </div>
              <div>
                <small>Kehadiran</small>
                <b>{r.att === null ? '—' : `${r.att}%`}</b>
              </div>
              <div>
                <small>Ujian</small>
                <b>{r.nExam ? `${r.lulus}/${r.nExam} lulus` : '—'}</b>
              </div>
              <div>
                <small>Nilai</small>
                <b>{r.nilai ?? '—'}</b>
              </div>
            </div>
          ))}
        </div>
      </section>
      <div className="detail-cols">
        <section className="content-card">
          <span className="overline">TREN</span>
          <h3 className="sub-h">Kehadiran (%)</h3>
          <LineChart data={rows.map((r) => ({ label: r.label, value: r.att }))} />
        </section>
        <section className="content-card">
          <span className="overline">TREN</span>
          <h3 className="sub-h">Setoran Hafalan (ayat)</h3>
          <BarChart
            data={rows.map((r) => ({ label: r.label, value: r.ayat || null }))}
            color="#3B3A78"
          />
        </section>
      </div>
    </>
  )
}

export function TrackRecordScreen() {
  const { data, session } = useApp()
  const santri = visibleSantri(data, session)
  const [id, setId] = useState(santri[0]?.id ?? '')
  const reg = santri.find((s) => s.id === id) ?? santri[0]
  return (
    <AdminShell
      title="Track Record Satu Tahun"
      crumb="Rekap & Track Record"
      actions={<RekapTabs active="trackRecord" />}
    >
      {!reg ? (
        <section className="content-card">
          <EmptyState icon="users" text="Belum ada mahasantri aktif." />
        </section>
      ) : (
        <>
          <section className="content-card" style={{ marginBottom: 20 }}>
            <div className="mhs-card flat">
              <div className="avatar large big">{initialsOf(reg.name)}</div>
              <div className="mhs-info">
                <strong>{reg.name}</strong>
                <span>Mahasantri {catOf(reg)}</span>
                <small>Binaan: {accountName(data, data.groups[reg.id] ?? '')}</small>
              </div>
              <select
                className="filter-select"
                value={reg.id}
                onChange={(e) => setId(e.target.value)}
                aria-label="Pilih mahasantri"
              >
                {santri.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </section>
          <TrackRecordBody reg={reg} />
        </>
      )}
      <div style={{ display: 'none' }}>
        {StatusBadge.length}
        {fmtDate(todayISO())}
      </div>
    </AdminShell>
  )
}
