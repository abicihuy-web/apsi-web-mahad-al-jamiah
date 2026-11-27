'use client'
import { useState } from 'react'
import { AdminShell } from './admin'
import { ProgressBar, Ring } from './charts'
import {
  Button,
  EmptyState,
  Field,
  Icon,
  Modal,
  StatCard,
  StatusBadge,
  TableSkeleton,
  initialsOf,
  useLoading,
  useToast,
} from './ui'
import { JUZ_FILTER, SURAH, TARGETS } from './quran'
import {
  accountName,
  catOf,
  fmtDate,
  hafalanProgress,
  needsMurajaah,
  surahStats,
  todayISO,
  uid,
  useApp,
  visibleSantri,
  type Registrant,
} from './store'

const sTone = (s: string) =>
  s === 'Lancar' ? 'success' : s === 'Perlu Murajaah' ? 'warning' : 'neutral'

// ================= 4.2a Hafalan admin =================
export function HafalanScreen() {
  const { data, session, role, update, go } = useApp()
  const loading = useLoading()
  const [q, setQ] = useState('')
  const [f, setF] = useState('')
  const santri = visibleSantri(data, session)
  const prog = santri.map((s) => hafalanProgress(data, s.id)).filter(Boolean) as { pct: number }[]
  const avg = prog.length ? Math.round(prog.reduce((a, p) => a + p.pct, 0) / prog.length) : null
  const murajaah = santri.filter((s) => needsMurajaah(data, s.id)).length
  const statusOf = (s: Registrant) =>
    needsMurajaah(data, s.id)
      ? 'Perlu Murajaah'
      : data.setoran.some((x) => x.regId === s.id)
        ? 'Lancar'
        : 'Belum Setor'
  const rows = santri.filter(
    (s) => (!q || s.name.toLowerCase().includes(q.toLowerCase())) && (!f || statusOf(s) === f),
  )
  const musy = data.accounts.filter((a) => a.role === 'musyrifah')
  const setT = (id: string, v: string) =>
    update((d) => ({ ...d, targets: { ...d.targets, [id]: v } }))
  const setG = (id: string, v: string) =>
    update((d) => ({ ...d, groups: { ...d.groups, [id]: v } }))
  return (
    <AdminShell title="Hafalan" crumb="Hafalan">
      <div className="summary-grid">
        <StatCard label="JUMLAH MAHASANTRI" value={santri.length} icon="users" />
        <StatCard label="RATA-RATA PROGRES" value={avg === null ? '—' : `${avg}%`} icon="chart" />
        <StatCard label="PERLU MURAJAAH" value={murajaah} icon="book" warm />
      </div>
      <section className="content-card">
        <div className="filter-bar">
          <div className="search wide">
            <Icon name="search" size={16} />
            <input
              placeholder="Cari nama mahasantri..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <select className="filter-select" value={f} onChange={(e) => setF(e.target.value)}>
            <option value="">Semua status</option>
            <option>Lancar</option>
            <option>Perlu Murajaah</option>
            <option>Belum Setor</option>
          </select>
        </div>
        {loading ? (
          <TableSkeleton cols={6} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon="book"
            text={
              santri.length
                ? 'Tidak ada mahasantri yang cocok dengan filter.'
                : 'Belum ada mahasantri aktif. Mahasantri muncul setelah proses Check-In.'
            }
            action={
              role === 'admin' && !santri.length ? (
                <Button kind="secondary" onClick={() => go('checkin')}>
                  Buka Check-In
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>NAMA</th>
                  <th>KELOMPOK</th>
                  <th>JUZ / TARGET</th>
                  <th>PROGRES</th>
                  <th>STATUS</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const p = hafalanProgress(data, s.id)
                  const st = statusOf(s)
                  return (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.name}</strong>
                        <br />
                        <small className="muted-s">{catOf(s)}</small>
                      </td>
                      <td>
                        {role === 'admin' ? (
                          <select
                            className="cell-select"
                            value={data.groups[s.id] ?? ''}
                            onChange={(e) => setG(s.id, e.target.value)}
                            aria-label={`Kelompok ${s.name}`}
                          >
                            <option value="">Pilih Kelompok</option>
                            {musy.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          accountName(data, data.groups[s.id] ?? '')
                        )}
                      </td>
                      <td>
                        <select
                          className="cell-select"
                          value={data.targets[s.id] ?? ''}
                          onChange={(e) => setT(s.id, e.target.value)}
                          aria-label={`Target ${s.name}`}
                        >
                          <option value="">[TARGET]</option>
                          {Object.keys(TARGETS).map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                        </select>
                      </td>
                      <td className="pcell">
                        <ProgressBar pct={p ? p.pct : null} />
                        <small>{p ? `${p.pct}%` : 'Atur target'}</small>
                      </td>
                      <td>
                        <StatusBadge tone={sTone(st)}>{st}</StatusBadge>
                      </td>
                      <td>
                        <Button
                          kind="secondary"
                          onClick={() =>
                            go({ name: 'hafalanDetail', id: s.id, from: { name: 'hafalan' } })
                          }
                        >
                          Lihat Detail
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminShell>
  )
}

// ================= 4.2b / 4.2c Detail (responsif) =================
export function HafalanDetailBody({
  reg,
  staff,
  initialJuz,
}: {
  reg: Registrant
  staff: boolean
  initialJuz?: string
}) {
  const { data, session, update } = useApp()
  const toast = useToast()
  const [juz, setJuz] = useState(initialJuz && JUZ_FILTER[initialJuz] ? initialJuz : 'Juz 30')
  const [flt, setFlt] = useState('')
  const [q, setQ] = useState('')
  const [modal, setModal] = useState<null | {
    surah: string
    from: string
    to: string
    date: string
    listener: string
    quality: string
    e: Record<string, string>
  }>(null)
  const stats = surahStats(data, reg.id)
  const [lo, hi] = JUZ_FILTER[juz]
  const list = stats.filter(
    (s) =>
      s.n >= lo &&
      s.n <= hi &&
      (!flt || s.status === flt) &&
      (!q || s.name.toLowerCase().includes(q.toLowerCase())),
  )
  const p = hafalanProgress(data, reg.id)
  const done = stats.filter((s) => s.pct === 100).length
  const ayat = stats.reduce((a, s) => a + s.covered, 0)
  const murajaah = stats.filter((s) => s.status === 'Perlu Murajaah').length
  const history = data.setoran
    .filter((x) => x.regId === reg.id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  const target = data.targets[reg.id] ?? ''

  const save = () => {
    if (!modal) return
    const e: Record<string, string> = {}
    const idx = Number(modal.surah)
    const total = SURAH[idx - 1]?.[1] ?? 0
    const from = Number(modal.from),
      to = Number(modal.to)
    if (!idx) e.surah = 'Pilih surah.'
    if (!Number.isInteger(from) || from < 1 || (total && from > total))
      e.from = `Ayat awal 1–${total || '…'}.`
    if (!Number.isInteger(to) || to < from || (total && to > total))
      e.to = `Ayat akhir ${from || 1}–${total || '…'}.`
    if (!modal.date) e.date = 'Tanggal wajib diisi.'
    if (!modal.listener.trim()) e.listener = 'Penyimak wajib diisi.'
    if (Object.keys(e).length) return setModal({ ...modal, e })
    update((d) => ({
      ...d,
      setoran: [
        ...d.setoran,
        {
          id: uid('s'),
          regId: reg.id,
          surah: idx,
          from,
          to,
          date: modal.date,
          listener: modal.listener.trim(),
          quality: modal.quality as 'Lancar',
        },
      ],
    }))
    toast('Setoran ditambahkan.')
    setModal(null)
  }

  return (
    <>
      <section className="content-card prof-head">
        <div className="mhs-card flat">
          <div className="avatar large big">{initialsOf(reg.name)}</div>
          <div className="mhs-info">
            <strong>{reg.name}</strong>
            <span>Mahasantri {catOf(reg)}</span>
            <small>Binaan: {accountName(data, data.groups[reg.id] ?? '')}</small>
          </div>
          {staff && (
            <Button
              icon="plus"
              onClick={() =>
                setModal({
                  surah: '',
                  from: '',
                  to: '',
                  date: todayISO(),
                  listener: session?.name ?? '',
                  quality: 'Lancar',
                  e: {},
                })
              }
            >
              Tambah Setoran
            </Button>
          )}
        </div>
      </section>

      <div className="detail-cols">
        <section className="content-card prog-card">
          <span className="overline">PROGRES HAFALAN</span>
          <div className="prog-body">
            <Ring pct={p?.pct ?? 0}>{p ? <strong>{p.pct}%</strong> : <strong>—</strong>}</Ring>
            <div className="prog-nums">
              <div>
                <strong>{ayat}</strong>
                <small>ayat dihafal</small>
              </div>
              <div>
                <strong>{done}</strong>
                <small>surah selesai</small>
              </div>
              <div>
                <strong>{murajaah}</strong>
                <small>perlu murajaah</small>
              </div>
            </div>
          </div>
          <small className="muted-p">
            Target: {target || '[TARGET] belum diatur'}
            {p ? ` • ${p.covered}/${p.total} ayat` : ''}
          </small>
        </section>

        <section className="content-card hist-card">
          <span className="overline">RIWAYAT SETORAN</span>
          {history.length === 0 ? (
            <EmptyState icon="book" text="Belum ada setoran." />
          ) : (
            <ul className="timeline">
              {history.slice(0, 6).map((h) => (
                <li key={h.id}>
                  <i className={h.quality === 'Lancar' ? 'ok' : 'warn'} />
                  <div>
                    <strong>
                      {SURAH[h.surah - 1][0]} : {h.from}–{h.to}
                    </strong>
                    <small>
                      {fmtDate(h.date)} • {h.listener}
                    </small>
                  </div>
                  <StatusBadge tone={sTone(h.quality)}>{h.quality}</StatusBadge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="content-card">
        <div className="card-heading">
          <div>
            <span className="overline">PER SURAH</span>
            <h2>Daftar Surah</h2>
          </div>
        </div>
        <div className="chips">
          {Object.keys(JUZ_FILTER).map((j) => (
            <button key={j} className={juz === j ? 'on' : ''} onClick={() => setJuz(j)}>
              {j}
            </button>
          ))}
        </div>
        <div className="filter-bar">
          <div className="search wide">
            <Icon name="search" size={16} />
            <input placeholder="Cari surah..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="filter-select" value={flt} onChange={(e) => setFlt(e.target.value)}>
            <option value="">Semua status</option>
            <option>Lancar</option>
            <option>Perlu Murajaah</option>
            <option>Belum</option>
          </select>
        </div>
        {list.length === 0 ? (
          <EmptyState text="Tidak ada surah yang cocok." />
        ) : (
          <>
            <div className="table-wrap only-desktop">
              <table>
                <thead>
                  <tr>
                    <th>SURAH</th>
                    <th>RENTANG AYAT</th>
                    <th>STATUS</th>
                    <th>PROGRES</th>
                    <th>SETORAN TERAKHIR</th>
                    <th>PENYIMAK</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((s) => (
                    <tr key={s.n}>
                      <td>
                        <strong>
                          {s.n}. {s.name}
                        </strong>
                      </td>
                      <td>1–{s.total}</td>
                      <td>
                        <StatusBadge tone={sTone(s.status)}>{s.status}</StatusBadge>
                      </td>
                      <td className="pcell">
                        <ProgressBar pct={s.pct} />
                        <small>{s.pct}%</small>
                      </td>
                      <td>{s.last ? fmtDate(s.last) : '—'}</td>
                      <td>{s.listener || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="surah-cards only-mobile">
              {list.map((s) => (
                <div key={s.n} className="surah-card">
                  <div className="sc-top">
                    <strong>
                      {s.n}. {s.name}
                    </strong>
                    <StatusBadge tone={sTone(s.status)}>{s.status}</StatusBadge>
                  </div>
                  <small>
                    Ayat 1–{s.total}
                    {s.last ? ` • setoran ${fmtDate(s.last)}` : ''}
                  </small>
                  <div className="pcell">
                    <ProgressBar pct={s.pct} />
                    <small>{s.pct}%</small>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {modal && (
        <Modal
          title="Tambah Setoran"
          onClose={() => setModal(null)}
          footer={
            <>
              <Button kind="secondary" onClick={() => setModal(null)}>
                Batal
              </Button>
              <Button onClick={save}>Simpan Setoran</Button>
            </>
          }
        >
          {(() => {
            const set = (k: string, v: string) =>
              setModal({ ...modal, [k]: v, e: { ...modal.e, [k]: '' } })
            const e = modal.e
            const total = SURAH[Number(modal.surah) - 1]?.[1]
            return (
              <>
                <Field label="SURAH *" error={e.surah}>
                  <select value={modal.surah} onChange={(x) => set('surah', x.target.value)}>
                    <option value="">Pilih surah</option>
                    {SURAH.map(([n, t], i) => (
                      <option key={n} value={i + 1}>
                        {i + 1}. {n} ({t} ayat)
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="form-grid">
                  <Field label="DARI AYAT *" error={e.from}>
                    <input
                      inputMode="numeric"
                      value={modal.from}
                      onChange={(x) => set('from', x.target.value.replace(/\D/g, ''))}
                      placeholder="1"
                    />
                  </Field>
                  <Field
                    label="SAMPAI AYAT *"
                    error={e.to}
                    hint={total ? `Maksimal ${total}` : undefined}
                  >
                    <input
                      inputMode="numeric"
                      value={modal.to}
                      onChange={(x) => set('to', x.target.value.replace(/\D/g, ''))}
                    />
                  </Field>
                  <Field label="TANGGAL *" error={e.date}>
                    <input
                      type="date"
                      value={modal.date}
                      onChange={(x) => set('date', x.target.value)}
                    />
                  </Field>
                  <Field label="KUALITAS">
                    <select value={modal.quality} onChange={(x) => set('quality', x.target.value)}>
                      <option>Lancar</option>
                      <option>Perlu Murajaah</option>
                    </select>
                  </Field>
                </div>
                <Field label="PENYIMAK *" error={e.listener}>
                  <input value={modal.listener} onChange={(x) => set('listener', x.target.value)} />
                </Field>
              </>
            )
          })()}
        </Modal>
      )}
    </>
  )
}

export function HafalanDetailScreen() {
  const { data, route } = useApp()
  const reg = data.registrants.find((r) => r.id === route.id)
  return (
    <AdminShell title="Detail Progres Hafalan" crumb="Hafalan / Detail" showBack>
      {reg ? (
        <HafalanDetailBody reg={reg} staff />
      ) : (
        <section className="content-card">
          <EmptyState text="Mahasantri tidak ditemukan." />
        </section>
      )}
    </AdminShell>
  )
}
