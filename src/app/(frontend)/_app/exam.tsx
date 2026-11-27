'use client'
import { useState } from 'react'
import { AdminShell } from './admin'
import {
  Button,
  EmptyState,
  Field,
  Icon,
  Modal,
  StatusBadge,
  TableSkeleton,
  initialsOf,
  useLoading,
  useToast,
} from './ui'
import {
  HARI,
  catOf,
  dateToISO,
  examState,
  fmtDate,
  isoToDate,
  resultOf,
  santriList,
  todayISO,
  uid,
  useApp,
  weightedTotal,
  type Data,
  type Exam,
  type ExamResult,
  type Registrant,
} from './store'

const BULAN_PANJANG = [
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
const eTone = (s: string) =>
  s === 'Selesai' ? 'success' : s === 'Berlangsung' ? 'warning' : 'info'

export function ExamTabs({ active }: { active: 'exams' | 'examResults' | 'syahadah' }) {
  const { go } = useApp()
  return (
    <div className="seg">
      <button className={active === 'exams' ? 'on' : ''} onClick={() => go('exams')}>
        Jadwal
      </button>
      <button className={active === 'examResults' ? 'on' : ''} onClick={() => go('examResults')}>
        Peserta & Hasil
      </button>
      <button className={active === 'syahadah' ? 'on' : ''} onClick={() => go('syahadah')}>
        Syahadah
      </button>
    </div>
  )
}

const reg = (d: Data, id: string) => d.registrants.find((r) => r.id === id)
export function ResultBadge({ r }: { r?: ExamResult }) {
  return r ? (
    <StatusBadge tone={r.passed ? 'success' : 'error'}>
      {r.passed ? 'Lulus' : 'Belum Lulus'}
    </StatusBadge>
  ) : (
    <StatusBadge tone="neutral">Menunggu</StatusBadge>
  )
}

export function ResultDetailModal({ res, onClose }: { res: ExamResult; onClose: () => void }) {
  const { data } = useApp()
  const r = reg(data, res.regId)
  const ex = data.exams.find((e) => e.id === res.examId)
  return (
    <Modal
      title="Hasil Penilaian"
      onClose={onClose}
      footer={
        <Button kind="secondary" onClick={onClose}>
          Tutup
        </Button>
      }
    >
      <p className="muted-p">
        <strong>{r?.name}</strong> — {ex?.kind} ({ex ? fmtDate(ex.date) : '—'})
      </p>
      <div className="table-wrap compact">
        <table>
          <thead>
            <tr>
              <th>KRITERIA</th>
              <th>BOBOT</th>
              <th>NILAI</th>
            </tr>
          </thead>
          <tbody>
            {data.settings.criteria.map((c, i) => (
              <tr key={i}>
                <td>{c.name}</td>
                <td>{c.weight}%</td>
                <td>
                  <strong>{res.scores[i] ?? '—'}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="cost-line" style={{ marginTop: 12 }}>
        <span>Total</span>
        <strong>{res.total}</strong>
      </div>
      <div className="cost-line">
        <span>Keputusan</span>
        <ResultBadge r={res} />
      </div>
      {res.note && (
        <p className="muted-p" style={{ marginTop: 10 }}>
          Catatan penguji: {res.note}
        </p>
      )}
    </Modal>
  )
}

// ================= 5.1 Jadwal Ujian =================
const emptyEx = {
  kind: '',
  date: '',
  session: '',
  place: '',
  material: '',
  examinerId: '',
  quota: '',
  participants: [] as string[],
}

export function ExamsScreen() {
  const { data, update, go } = useApp()
  const toast = useToast()
  const loading = useLoading()
  const [view, setView] = useState<'list' | 'cal'>('list')
  const [q, setQ] = useState('')
  const [st, setSt] = useState('')
  const [modal, setModal] = useState<null | {
    id?: string
    v: typeof emptyEx
    e: Record<string, string>
  }>(null)
  const [del, setDel] = useState<Exam | null>(null)
  const [month, setMonth] = useState(() => {
    const d = new Date()
    d.setDate(1)
    return d
  })
  const penguji = data.accounts.filter((a) => a.role === 'penguji')
  const santri = santriList(data)
  const rows = [...data.exams]
    .filter(
      (e) => (!st || examState(e) === st) && (!q || e.kind.toLowerCase().includes(q.toLowerCase())),
    )
    .sort((a, b) => (a.date + a.session).localeCompare(b.date + b.session))
  const pName = (id: string) => data.accounts.find((a) => a.id === id)?.name ?? '—'

  const edit = (x: Exam) =>
    setModal({
      id: x.id,
      v: {
        kind: x.kind,
        date: x.date,
        session: x.session,
        place: x.place,
        material: x.material,
        examinerId: x.examinerId,
        quota: x.quota === null ? '' : String(x.quota),
        participants: x.participants,
      },
      e: {},
    })
  const save = () => {
    if (!modal) return
    const { v, id } = modal
    const e: Record<string, string> = {}
    if (v.kind.trim().length < 3) e.kind = 'Jenis ujian wajib diisi.'
    if (!v.date) e.date = 'Tanggal wajib diisi.'
    if (!v.session.trim()) e.session = 'Sesi wajib diisi.'
    if (!v.examinerId) e.examinerId = 'Tugaskan penguji.'
    if (v.quota && (!/^\d+$/.test(v.quota) || Number(v.quota) < 1)) e.quota = 'Isi angka bulat ≥ 1.'
    else if (v.quota && v.participants.length > Number(v.quota))
      e.quota = `Peserta (${v.participants.length}) melebihi kuota.`
    if (Object.keys(e).length) return setModal({ ...modal, e })
    const base = {
      kind: v.kind.trim(),
      date: v.date,
      session: v.session.trim(),
      place: v.place.trim(),
      material: v.material.trim(),
      examinerId: v.examinerId,
      quota: v.quota ? Number(v.quota) : null,
      participants: v.participants,
    }
    update((d) => ({
      ...d,
      exams: id
        ? d.exams.map((x) => (x.id === id ? { ...x, ...base } : x))
        : [...d.exams, { id: uid('e'), ...base, queue: {}, attendance: {} }],
    }))
    toast(id ? 'Jadwal diperbarui.' : 'Jadwal ditambahkan.')
    setModal(null)
  }
  const assign = (id: string, examinerId: string) => {
    update((d) => ({ ...d, exams: d.exams.map((x) => (x.id === id ? { ...x, examinerId } : x)) }))
    toast('Penguji ditugaskan.')
  }

  const first = new Date(month)
  const off = (first.getDay() + 6) % 7
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(month.getFullYear(), month.getMonth(), 1 - off + i)
    return d
  })

  return (
    <AdminShell
      title="Jadwal Ujian"
      crumb="Ujian"
      actions={
        <>
          <div className="seg">
            <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}>
              Daftar
            </button>
            <button className={view === 'cal' ? 'on' : ''} onClick={() => setView('cal')}>
              Kalender
            </button>
          </div>
          <Button icon="plus" onClick={() => setModal({ v: emptyEx, e: {} })}>
            Tambah Jadwal
          </Button>
        </>
      }
    >
      <div className="exam-tabs">
        <ExamTabs active="exams" />
      </div>
      <section className="content-card">
        {view === 'list' ? (
          <>
            <div className="filter-bar">
              <div className="search wide">
                <Icon name="search" size={16} />
                <input
                  placeholder="Cari jenis ujian..."
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
              <select className="filter-select" value={st} onChange={(e) => setSt(e.target.value)}>
                <option value="">Semua status</option>
                <option>Terjadwal</option>
                <option>Berlangsung</option>
                <option>Selesai</option>
              </select>
            </div>
            {loading ? (
              <TableSkeleton cols={6} />
            ) : rows.length === 0 ? (
              <EmptyState
                icon="exam"
                text={
                  data.exams.length ? 'Tidak ada jadwal yang cocok.' : 'Belum ada jadwal ujian.'
                }
                action={
                  !data.exams.length ? (
                    <Button
                      kind="secondary"
                      icon="plus"
                      onClick={() => setModal({ v: emptyEx, e: {} })}
                    >
                      Tambah Jadwal
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>JENIS</th>
                      <th>TANGGAL & SESI</th>
                      <th>PENGUJI</th>
                      <th>PESERTA</th>
                      <th>STATUS</th>
                      <th>AKSI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((x) => (
                      <tr key={x.id}>
                        <td>
                          <strong>{x.kind}</strong>
                          <br />
                          <small className="muted-s">{x.place || 'Aula Ma\'had Al-Jami\'ah'}</small>
                        </td>
                        <td>
                          {fmtDate(x.date)}
                          <br />
                          <small className="muted-s">{x.session}</small>
                        </td>
                        <td>
                          <select
                            className="cell-select"
                            value={x.examinerId}
                            onChange={(e) => assign(x.id, e.target.value)}
                            aria-label={`Penguji ${x.kind}`}
                          >
                            <option value="">Pilih penguji</option>
                            {penguji.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          {x.participants.length}
                          {x.quota ? ` / ${x.quota}` : ''}
                        </td>
                        <td>
                          <StatusBadge tone={eTone(examState(x))}>{examState(x)}</StatusBadge>
                        </td>
                        <td>
                          <div className="row-actions">
                            <button className="text-action" onClick={() => edit(x)}>
                              <Icon name="edit" size={15} />
                              Ubah
                            </button>
                            <button className="text-action danger" onClick={() => setDel(x)}>
                              <Icon name="trash" size={15} />
                              Hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : (
          <div>
            <div className="week-head">
              <Button
                kind="secondary"
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
              >
                ← Sebelumnya
              </Button>
              <strong>
                {BULAN_PANJANG[month.getMonth()]} {month.getFullYear()}
              </strong>
              <Button
                kind="secondary"
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
              >
                Berikutnya →
              </Button>
            </div>
            <div className="month-grid">
              {HARI.map((h) => (
                <div key={h} className="mh">
                  {h}
                </div>
              ))}
              {cells.map((d) => {
                const iso = dateToISO(d)
                const ev = data.exams.filter((x) => x.date === iso)
                return (
                  <div
                    key={iso}
                    className={`mc ${d.getMonth() !== month.getMonth() ? 'out' : ''} ${iso === todayISO() ? 'today' : ''}`}
                  >
                    <span>{d.getDate()}</span>
                    {ev.map((x) => (
                      <button key={x.id} onClick={() => edit(x)} title={x.kind}>
                        {x.session} • {x.kind}
                      </button>
                    ))}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </section>

      {modal && (
        <Modal
          wide
          title={modal.id ? 'Ubah Jadwal Ujian' : 'Tambah Jadwal Ujian'}
          onClose={() => setModal(null)}
          footer={
            <>
              <Button kind="secondary" onClick={() => setModal(null)}>
                Batal
              </Button>
              <Button onClick={save}>{modal.id ? 'Simpan' : 'Tambah'}</Button>
            </>
          }
        >
          {(() => {
            const set = (k: string, val: unknown) =>
              setModal({ ...modal, v: { ...modal.v, [k]: val }, e: { ...modal.e, [k]: '' } })
            const v = modal.v,
              e = modal.e
            return (
              <div className="form-grid">
                <Field label="JENIS UJIAN *" error={e.kind}>
                  <input
                    value={v.kind}
                    onChange={(x) => set('kind', x.target.value)}
                    placeholder="Contoh: Ujian Terbuka Tahfidz Juz 30"
                  />
                </Field>
                <Field label="TANGGAL *" error={e.date}>
                  <input type="date" value={v.date} onChange={(x) => set('date', x.target.value)} />
                </Field>
                <Field label="SESI *" error={e.session}>
                  <input
                    value={v.session}
                    onChange={(x) => set('session', x.target.value)}
                    placeholder="Contoh: Sesi 1"
                  />
                </Field>
                <Field label="LOKASI">
                  <input
                    value={v.place}
                    onChange={(x) => set('place', x.target.value)}
                    placeholder="Contoh: Aula Ma'had Al-Jami'ah"
                  />
                </Field>
                <Field label="MATERI UJIAN">
                  <input
                    value={v.material}
                    onChange={(x) => set('material', x.target.value)}
                    placeholder="Contoh: Juz 30 (Surah An-Naba' s.d. An-Nas)"
                  />
                </Field>
                <Field label="PENGUJI *" error={e.examinerId}>
                  <select value={v.examinerId} onChange={(x) => set('examinerId', x.target.value)}>
                    <option value="">Tugaskan penguji</option>
                    {penguji.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="KUOTA" error={e.quota} hint="Kosongkan bila tanpa batas">
                  <input
                    inputMode="numeric"
                    value={v.quota}
                    onChange={(x) => set('quota', x.target.value.replace(/\D/g, ''))}
                  />
                </Field>
                <div />
                <div style={{ gridColumn: '1 / -1' }}>
                  <div className="pick-head">
                    <span className="lbl">PESERTA ({v.participants.length})</span>
                    {santri.length > 0 && (
                      <button
                        className="auth-link dark"
                        type="button"
                        onClick={() =>
                          set(
                            'participants',
                            v.participants.length === santri.length ? [] : santri.map((s) => s.id),
                          )
                        }
                      >
                        {v.participants.length === santri.length ? 'Kosongkan' : 'Pilih semua'}
                      </button>
                    )}
                  </div>
                  {santri.length === 0 ? (
                    <p className="muted-p">Belum ada mahasantri aktif (muncul setelah check-in).</p>
                  ) : (
                    <div className="pick-list">
                      {santri.map((s) => (
                        <label key={s.id} className="check">
                          <input
                            type="checkbox"
                            checked={v.participants.includes(s.id)}
                            onChange={(x) =>
                              set(
                                'participants',
                                x.target.checked
                                  ? [...v.participants, s.id]
                                  : v.participants.filter((i) => i !== s.id),
                              )
                            }
                          />
                          <span>
                            {s.name} <small className="muted-s">({catOf(s)})</small>
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          })()}
          {penguji.length === 0 && (
            <div className="notice info" style={{ marginTop: 12 }}>
              <Icon name="alert" />
              <p>Belum ada akun penguji. Tambahkan di Pengaturan.</p>
            </div>
          )}
        </Modal>
      )}
      {del && (
        <Modal
          title="Hapus Jadwal"
          onClose={() => setDel(null)}
          footer={
            <>
              <Button kind="secondary" onClick={() => setDel(null)}>
                Batal
              </Button>
              <Button
                kind="danger"
                onClick={() => {
                  update((d) => ({
                    ...d,
                    exams: d.exams.filter((x) => x.id !== del.id),
                    results: d.results.filter((r) => r.examId !== del.id),
                  }))
                  setDel(null)
                  toast('Jadwal dihapus.')
                }}
              >
                Ya, Hapus
              </Button>
            </>
          }
        >
          <p className="muted-p">Jadwal "{del.kind}" beserta hasil penilaiannya akan dihapus.</p>
        </Modal>
      )}
      <div style={{ display: 'none' }}>
        {go.length}
        {pName.length}
      </div>
    </AdminShell>
  )
}

// ================= Peserta & Hasil (state tidak lulus untuk admin) =================
export function ExamResultsScreen() {
  const { data, go } = useApp()
  const loading = useLoading()
  const [f, setF] = useState('')
  const [view, setView] = useState<ExamResult | null>(null)
  const rows = data.exams
    .flatMap((x) =>
      x.participants.map((p) => ({ x, r: reg(data, p), res: resultOf(data, x.id, p) })),
    )
    .filter(
      (t) =>
        t.r &&
        (!f ||
          (f === 'Menunggu' ? !t.res : f === 'Lulus' ? t.res?.passed : t.res && !t.res.passed)),
    )
  return (
    <AdminShell
      title="Peserta & Hasil Ujian"
      crumb="Ujian"
      actions={<ExamTabs active="examResults" />}
    >
      <section className="content-card">
        <div className="filter-bar">
          <select className="filter-select" value={f} onChange={(e) => setF(e.target.value)}>
            <option value="">Semua hasil</option>
            <option>Lulus</option>
            <option>Belum Lulus</option>
            <option>Menunggu</option>
          </select>
        </div>
        {loading ? (
          <TableSkeleton cols={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon="exam"
            text="Belum ada peserta ujian."
            action={
              <Button kind="secondary" onClick={() => go('exams')}>
                Kelola Jadwal
              </Button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>PESERTA</th>
                  <th>UJIAN</th>
                  <th>TANGGAL</th>
                  <th>NILAI</th>
                  <th>HASIL</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ x, r, res }) => (
                  <tr key={x.id + r!.id}>
                    <td>
                      <strong>{r!.name}</strong>
                      <br />
                      <small className="muted-s">{catOf(r!)}</small>
                    </td>
                    <td>{x.kind}</td>
                    <td>{fmtDate(x.date)}</td>
                    <td>{res ? res.total : '—'}</td>
                    <td>
                      <ResultBadge r={res} />
                    </td>
                    <td>
                      {res ? (
                        <button className="text-action" onClick={() => setView(res)}>
                          <Icon name="eye" size={15} />
                          Lihat Hasil
                        </button>
                      ) : (
                        <span className="muted-s">
                          {x.attendance?.[r!.id] === 'Tidak Hadir'
                            ? 'Tidak hadir'
                            : x.attendance?.[r!.id] === 'Hadir'
                              ? 'Hadir • belum dinilai'
                              : 'Kehadiran belum dicatat'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {view && <ResultDetailModal res={view} onClose={() => setView(null)} />}
    </AdminShell>
  )
}

// ================= 5.3a Syahadah =================
export function SyahadahCard({ res, r, exam }: { res: ExamResult; r?: Registrant; exam?: Exam }) {
  const issued = !!res.syahadahNo
  return (
    <div className="syahadah" id="syahadah-print">
      <div className="sy-frame">
        <small>MA'HAD AL-JAMI'AH UIN SUNAN AMPEL SURABAYA</small>
        <h2>Syahadah</h2>
        <p>Diberikan kepada</p>
        <strong className="sy-name">{r?.name ?? 'Mahasantri'}</strong>
        <p>
          yang telah dinyatakan lulus pada ujian <em>{exam?.kind ?? 'Ujian Terbuka Tahfidz Juz 30'}</em>
        </p>
        <div className="sy-meta">
          <div>
            <small>NOMOR SYAHADAH</small>
            <b>{issued ? res.syahadahNo : 'SYH/MAHAD/2026/001'}</b>
          </div>
          <div>
            <small>TANGGAL</small>
            <b>{issued ? fmtDate(res.syahadahDate) : fmtDate(todayISO())}</b>
          </div>
        </div>
      </div>
    </div>
  )
}

export function SyahadahScreen() {
  const { data, update, route } = useApp()
  const toast = useToast()
  const loading = useLoading()
  const passed = data.results.filter((r) => r.passed)
  const [sel, setSel] = useState(
    route.id && passed.some((p) => p.id === route.id) ? route.id : (passed[0]?.id ?? ''),
  )
  const cur = passed.find((p) => p.id === sel) ?? passed[0]
  const issue = (id: string) => {
    update((d) => {
      const n = d.syahadahSeq + 1
      return {
        ...d,
        syahadahSeq: n,
        results: d.results.map((r) =>
          r.id === id
            ? {
                ...r,
                syahadahNo: `SYH-${new Date().getFullYear()}-${String(n).padStart(4, '0')}`,
                syahadahDate: todayISO(),
              }
            : r,
        ),
      }
    })
    toast('Syahadah diterbitkan.')
  }
  return (
    <AdminShell
      title="Penerbitan Syahadah"
      crumb="Ujian / Syahadah"
      actions={<ExamTabs active="syahadah" />}
    >
      {loading ? (
        <section className="content-card">
          <TableSkeleton cols={3} />
        </section>
      ) : passed.length === 0 ? (
        <section className="content-card">
          <EmptyState icon="award" text="Belum ada peserta yang lulus ujian." />
        </section>
      ) : (
        <div className="admin-grid">
          <section className="content-card span-5">
            <div className="card-heading">
              <div>
                <span className="overline">PESERTA LULUS</span>
                <h2>Daftar Peserta</h2>
              </div>
            </div>
            <div className="pick-peserta">
              {passed.map((p) => {
                const r = reg(data, p.regId)
                const ex = data.exams.find((e) => e.id === p.examId)
                return (
                  <button
                    key={p.id}
                    className={`pp ${cur?.id === p.id ? 'on' : ''}`}
                    onClick={() => setSel(p.id)}
                  >
                    <div>
                      <strong>{r?.name}</strong>
                      <small>
                        {ex?.kind} • nilai {p.total}
                      </small>
                    </div>
                    <StatusBadge tone={p.syahadahNo ? 'success' : 'warning'}>
                      {p.syahadahNo ? 'Terbit' : 'Belum Terbit'}
                    </StatusBadge>
                  </button>
                )
              })}
            </div>
          </section>
          <section className="content-card span-7">
            <div className="card-heading">
              <div>
                <span className="overline">PRATINJAU</span>
                <h2>Sertifikat</h2>
              </div>
            </div>
            {cur && (
              <SyahadahCard
                res={cur}
                r={reg(data, cur.regId)}
                exam={data.exams.find((e) => e.id === cur.examId)}
              />
            )}
            <div className="reg-actions" style={{ justifyContent: 'flex-start' }}>
              <Button
                icon="award"
                disabled={!cur || !!cur.syahadahNo}
                onClick={() => cur && issue(cur.id)}
              >
                Terbitkan Syahadah
              </Button>
              <Button
                kind="secondary"
                icon="download"
                disabled={!cur?.syahadahNo}
                onClick={() => window.print()}
              >
                Unduh PDF
              </Button>
            </div>
            <small className="muted-p">
              Unduh PDF membuka dialog cetak; pilih "Simpan sebagai PDF".
            </small>
          </section>
        </div>
      )}
    </AdminShell>
  )
}

// ================= PENGUJI =================
const myExams = (d: Data, id: string) =>
  d.exams
    .filter((e) => e.examinerId === id)
    .sort((a, b) => (a.date + a.session).localeCompare(b.date + b.session))
const qState = (e: Exam, rid: string) => e.queue[rid] ?? 'Belum'
const attOf = (e: Exam, rid: string) => e.attendance?.[rid]
const attTone = (s?: string) =>
  s === 'Hadir' ? 'success' : s === 'Tidak Hadir' ? 'error' : 'neutral'
const qTone = (s: string) => (s === 'Selesai' ? 'success' : s === 'Sedang' ? 'warning' : 'neutral')

export function ExJadwalScreen() {
  const { data, session, update, go } = useApp()
  const toast = useToast()
  const loading = useLoading()
  const list = myExams(data, session!.id)
  const t = todayISO()
  const def =
    list.find((e) => e.date === t) ?? list.find((e) => e.date > t) ?? list[list.length - 1]
  const [selId, setSelId] = useState(def?.id ?? '')
  const [view, setView] = useState<ExamResult | null>(null)
  const ex = list.find((e) => e.id === selId) ?? def
  const mark = (e: Exam, rid: string, v: 'Hadir' | 'Tidak Hadir') => {
    update((d) => ({
      ...d,
      exams: d.exams.map((x) =>
        x.id === e.id
          ? {
              ...x,
              attendance: { ...x.attendance, [rid]: v },
              // peserta yang tidak hadir tidak masuk antrean penilaian
              queue: { ...x.queue, [rid]: v === 'Tidak Hadir' ? 'Selesai' : 'Belum' },
            }
          : x,
      ),
    }))
    toast(v === 'Hadir' ? 'Peserta dicatat hadir.' : 'Peserta dicatat tidak hadir.')
  }
  const start = (e: Exam, rid: string) => {
    if (attOf(e, rid) !== 'Hadir') return toast('Catat kehadiran peserta terlebih dahulu.', 'error')
    if (qState(e, rid) === 'Belum')
      update((d) => ({
        ...d,
        exams: d.exams.map((x) =>
          x.id === e.id ? { ...x, queue: { ...x.queue, [rid]: 'Sedang' } } : x,
        ),
      }))
    go({ name: 'exNilai', id: `${e.id}:${rid}`, from: { name: 'exJadwal' } })
  }
  return (
    <AdminShell title="Jadwal Ujian" crumb="Jadwal Ujian">
      {loading ? (
        <section className="content-card">
          <TableSkeleton cols={4} />
        </section>
      ) : !ex ? (
        <section className="content-card">
          <EmptyState icon="exam" text="Belum ada jadwal ujian yang ditugaskan kepada Anda." />
        </section>
      ) : (
        <>
          <div className="chips">
            {list.map((e) => (
              <button
                key={e.id}
                className={e.id === ex.id ? 'on' : ''}
                onClick={() => setSelId(e.id)}
              >
                {e.date === t ? 'Hari ini • ' : ''}
                {fmtDate(e.date)} • {e.session}
              </button>
            ))}
          </div>
          <div className="summary-grid">
            <div className="stat-card">
              <div className="stat-icon">
                <Icon name="exam" />
              </div>
              <div>
                <span>UJIAN</span>
                <strong style={{ fontSize: 17 }}>{ex.kind}</strong>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">
                <Icon name="calendar" />
              </div>
              <div>
                <span>{ex.date === t ? 'SESI HARI INI' : 'JADWAL'}</span>
                <strong style={{ fontSize: 17 }}>
                  {fmtDate(ex.date)} • {ex.session}
                </strong>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">
                <Icon name="book" />
              </div>
              <div>
                <span>MATERI</span>
                <strong style={{ fontSize: 17 }}>{ex.material || 'Juz 30 (Surah An-Naba\' s.d. An-Nas)'}</strong>
              </div>
            </div>
          </div>
          <section className="content-card">
            <div className="card-heading">
              <div>
                <span className="overline">ANTREAN</span>
                <h2>Daftar Peserta</h2>
              </div>
            </div>
            {ex.participants.length === 0 ? (
              <EmptyState text="Belum ada peserta pada sesi ini." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>NO.</th>
                      <th>PESERTA</th>
                      <th>KATEGORI</th>
                      <th>KEHADIRAN</th>
                      <th>STATUS</th>
                      <th>AKSI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ex.participants.map((pid, i) => {
                      const r = reg(data, pid)
                      if (!r) return null
                      const s = qState(ex, pid)
                      const res = resultOf(data, ex.id, pid)
                      return (
                        <tr key={pid}>
                          <td>
                            <span
                              className="row-number"
                              style={{ background: '#dff1e8', color: '#0f6b46' }}
                            >
                              {i + 1}
                            </span>
                          </td>
                          <td>
                            <strong>{r.name}</strong>
                          </td>
                          <td>{catOf(r)}</td>
                          <td>
                            <StatusBadge tone={attTone(attOf(ex, pid))}>
                              {attOf(ex, pid) ?? 'Belum dicatat'}
                            </StatusBadge>
                          </td>
                          <td>
                            <StatusBadge tone={qTone(s)}>{s}</StatusBadge>
                          </td>
                          <td>
                            {res ? null : attOf(ex, pid) !== 'Hadir' ? (
                              <div className="row-actions" style={{ display: 'flex', gap: 6 }}>
                                {attOf(ex, pid) !== 'Tidak Hadir' && (
                                  <Button kind="secondary" onClick={() => mark(ex, pid, 'Hadir')}>
                                    Hadir
                                  </Button>
                                )}
                                <Button
                                  kind="secondary"
                                  onClick={() =>
                                    mark(
                                      ex,
                                      pid,
                                      attOf(ex, pid) === 'Tidak Hadir' ? 'Hadir' : 'Tidak Hadir',
                                    )
                                  }
                                >
                                  {attOf(ex, pid) === 'Tidak Hadir'
                                    ? 'Ubah ke Hadir'
                                    : 'Tidak Hadir'}
                                </Button>
                              </div>
                            ) : null}
                            {s === 'Selesai' && res ? (
                              <button className="text-action" onClick={() => setView(res)}>
                                <Icon name="eye" size={15} />
                                Lihat Hasil
                              </button>
                            ) : attOf(ex, pid) === 'Hadir' ? (
                              <Button
                                kind={s === 'Sedang' ? 'primary' : 'secondary'}
                                onClick={() => start(ex, pid)}
                              >
                                {s === 'Sedang' ? 'Lanjutkan Penilaian' : 'Mulai Penilaian'}
                              </Button>
                            ) : null}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
      {view && <ResultDetailModal res={view} onClose={() => setView(null)} />}
    </AdminShell>
  )
}

export function ExNilaiScreen() {
  const { data, session, route, update, go } = useApp()
  const toast = useToast()
  const [exId, regId] = (route.id ?? ':').split(':')
  const ex = data.exams.find((e) => e.id === exId && e.examinerId === session!.id)
  const r = reg(data, regId)
  const existing = ex && r ? resultOf(data, ex.id, r.id) : undefined
  const absent = !!ex && !!r && attOf(ex, r.id) !== 'Hadir'
  const crit = data.settings.criteria
  const [scores, setScores] = useState<string[]>(() => crit.map(() => ''))
  const [note, setNote] = useState('')
  const [decision, setDecision] = useState<'' | 'Lulus' | 'Tidak Lulus'>('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [confirm, setConfirm] = useState(false)

  // daftar "perlu dinilai" bila tidak ada peserta dipilih
  if (!ex || !r) {
    const todo = myExams(data, session!.id).flatMap((e) =>
      e.participants
        .filter((p) => attOf(e, p) === 'Hadir' && qState(e, p) !== 'Selesai')
        .map((p) => ({ e, p })),
    )
    return (
      <AdminShell title="Penilaian" crumb="Penilaian">
        <section className="content-card">
          <div className="card-heading">
            <div>
              <span className="overline">PERLU DINILAI</span>
              <h2>Peserta Menunggu Penilaian</h2>
            </div>
          </div>
          {todo.length === 0 ? (
            <EmptyState
              icon="exam"
              text="Tidak ada peserta yang menunggu penilaian."
              action={
                <Button kind="secondary" onClick={() => go('exJadwal')}>
                  Lihat Jadwal Ujian
                </Button>
              }
            />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>PESERTA</th>
                    <th>UJIAN</th>
                    <th>TANGGAL</th>
                    <th>STATUS</th>
                    <th>AKSI</th>
                  </tr>
                </thead>
                <tbody>
                  {todo.map(({ e, p }) => {
                    const rr = reg(data, p)!
                    return (
                      <tr key={e.id + p}>
                        <td>
                          <strong>{rr.name}</strong>
                        </td>
                        <td>{e.kind}</td>
                        <td>{fmtDate(e.date)}</td>
                        <td>
                          <StatusBadge tone={qTone(qState(e, p))}>{qState(e, p)}</StatusBadge>
                        </td>
                        <td>
                          <Button
                            kind="secondary"
                            onClick={() => {
                              update((d) => ({
                                ...d,
                                exams: d.exams.map((x) =>
                                  x.id === e.id && !x.queue[p]
                                    ? { ...x, queue: { ...x.queue, [p]: 'Sedang' } }
                                    : x,
                                ),
                              }))
                              go({
                                name: 'exNilai',
                                id: `${e.id}:${p}`,
                                from: { name: 'exNilai' },
                              })
                            }}
                          >
                            {qState(e, p) === 'Sedang' ? 'Lanjutkan' : 'Mulai Penilaian'}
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

  if (absent && !existing)
    return (
      <AdminShell title="Form Penilaian" crumb="Penilaian" showBack>
        <section className="content-card">
          <EmptyState
            icon="exam"
            text="Peserta ini belum dicatat Hadir, sehingga belum dapat dinilai. Catat kehadiran di Jadwal Ujian."
            action={
              <Button kind="secondary" onClick={() => go('exJadwal')}>
                Buka Jadwal Ujian
              </Button>
            }
          />
        </section>
      </AdminShell>
    )
  const nums = scores.map((s) => (s === '' ? NaN : Number(s)))
  const total = weightedTotal(
    data,
    nums.map((n) => (Number.isNaN(n) ? 0 : n)),
  )
  const wsum = crit.reduce((a, c) => a + c.weight, 0)
  const validate = () => {
    const e: Record<string, string> = {}
    nums.forEach((n, i) => {
      if (Number.isNaN(n) || n < 0 || n > 100) e[`s${i}`] = 'Isi nilai 0–100.'
    })
    if (!decision) e.decision = 'Pilih keputusan Lulus atau Tidak Lulus.'
    if (decision === 'Tidak Lulus' && !note.trim())
      e.note = 'Catatan wajib diisi untuk keputusan Tidak Lulus.'
    setErrors(e)
    if (Object.keys(e).length) {
      toast('Lengkapi penilaian terlebih dahulu.', 'error')
      return
    }
    setConfirm(true)
  }
  const finalize = () => {
    if (absent) return toast('Peserta belum dicatat Hadir.', 'error')
    update((d) => ({
      ...d,
      results: [
        ...d.results.filter((x) => !(x.examId === ex.id && x.regId === r.id)),
        {
          id: uid('h'),
          examId: ex.id,
          regId: r.id,
          scores: nums,
          total,
          passed: decision === 'Lulus',
          note: note.trim(),
          at: new Date().toISOString(),
          syahadahNo: '',
          syahadahDate: '',
        },
      ],
      exams: d.exams.map((x) =>
        x.id === ex.id ? { ...x, queue: { ...x.queue, [r.id]: 'Selesai' } } : x,
      ),
    }))
    setConfirm(false)
    toast('Nilai disimpan.')
    go('exJadwal')
  }

  return (
    <AdminShell title="Form Penilaian" crumb="Penilaian" showBack>
      <div className="admin-grid">
        <section className="content-card span-4">
          <div className="mhs-card flat col">
            <div className="avatar large big">{initialsOf(r.name)}</div>
            <div className="mhs-info">
              <strong>{r.name}</strong>
              <span>Mahasantri {catOf(r)}</span>
              <small>{r.regNo}</small>
            </div>
          </div>
          <div className="divider" />
          <div className="cost-line">
            <span>Ujian</span>
            <strong>{ex.kind}</strong>
          </div>
          <div className="cost-line">
            <span>Jadwal</span>
            <strong>
              {fmtDate(ex.date)} • {ex.session}
            </strong>
          </div>
          <div className="cost-line">
            <span>Materi ujian</span>
            <strong>{ex.material || 'Juz 30 (Surah An-Naba\' s.d. An-Nas)'}</strong>
          </div>
        </section>
        <section className="content-card span-8">
          {existing ? (
            <>
              <div className="notice ok">
                <Icon name="check" />
                <p>Penilaian peserta ini sudah final dan tidak dapat diubah.</p>
              </div>
              <div className="table-wrap compact" style={{ marginTop: 14 }}>
                <table>
                  <thead>
                    <tr>
                      <th>KRITERIA</th>
                      <th>BOBOT</th>
                      <th>NILAI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {crit.map((c, i) => (
                      <tr key={i}>
                        <td>{c.name}</td>
                        <td>{c.weight}%</td>
                        <td>
                          <strong>{existing.scores[i]}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="cost-line" style={{ marginTop: 12 }}>
                <span>Total</span>
                <strong>{existing.total}</strong>
              </div>
              <div className="cost-line">
                <span>Keputusan</span>
                <ResultBadge r={existing} />
              </div>
              <div className="reg-actions" style={{ justifyContent: 'flex-start' }}>
                <Button onClick={() => go('exJadwal')}>Kembali ke Jadwal</Button>
              </div>
            </>
          ) : (
            <>
              <div className="card-heading">
                <div>
                  <span className="overline">KRITERIA PENILAIAN</span>
                  <h2>Nilai Peserta</h2>
                </div>
                <span className="required-note">Skala 0–100</span>
              </div>
              {wsum !== 100 && (
                <div className="notice info" style={{ marginBottom: 14 }}>
                  <Icon name="alert" />
                  <p>
                    Total bobot kriteria saat ini {wsum}% [KRITERIA & BOBOT DARI SRS]. Admin dapat
                    mengaturnya di Pengaturan.
                  </p>
                </div>
              )}
              <div className="crit-list">
                {crit.map((c, i) => (
                  <div key={i} className="crit-row">
                    <div>
                      <strong>{c.name}</strong>
                      <small>Bobot {c.weight}%</small>
                    </div>
                    <div>
                      <input
                        className={`cell-input ${errors[`s${i}`] ? 'bad' : ''}`}
                        inputMode="decimal"
                        value={scores[i]}
                        onChange={(e) => {
                          setScores(
                            scores.map((s, j) =>
                              j === i ? e.target.value.replace(/[^\d.]/g, '') : s,
                            ),
                          )
                          setErrors({ ...errors, [`s${i}`]: '' })
                        }}
                        aria-label={`Nilai ${c.name}`}
                        placeholder="0–100"
                      />
                      {errors[`s${i}`] && <small className="field-error">{errors[`s${i}`]}</small>}
                    </div>
                  </div>
                ))}
              </div>
              <div className="total-box">
                <span>TOTAL NILAI (OTOMATIS)</span>
                <strong>{total}</strong>
              </div>
              <Field label="CATATAN PENGUJI" error={errors.note}>
                <textarea
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value)
                    setErrors({ ...errors, note: '' })
                  }}
                  placeholder="Catatan untuk peserta"
                />
              </Field>
              <div className={`decision ${errors.decision ? 'has-error' : ''}`}>
                <span className="lbl">KEPUTUSAN *</span>
                <label className={decision === 'Lulus' ? 'on ok' : ''}>
                  <input
                    type="radio"
                    name="dec"
                    checked={decision === 'Lulus'}
                    onChange={() => {
                      setDecision('Lulus')
                      setErrors({ ...errors, decision: '' })
                    }}
                  />
                  Lulus
                </label>
                <label className={decision === 'Tidak Lulus' ? 'on bad' : ''}>
                  <input
                    type="radio"
                    name="dec"
                    checked={decision === 'Tidak Lulus'}
                    onChange={() => {
                      setDecision('Tidak Lulus')
                      setErrors({ ...errors, decision: '' })
                    }}
                  />
                  Tidak Lulus
                </label>
              </div>
              {errors.decision && <small className="field-error">{errors.decision}</small>}
              <div className="form-footer">
                <Button kind="secondary" onClick={() => go('exJadwal')}>
                  Batal
                </Button>
                <Button icon="check" onClick={validate}>
                  Simpan Nilai
                </Button>
              </div>
            </>
          )}
        </section>
      </div>
      {confirm && (
        <Modal
          title="Konfirmasi Penilaian"
          onClose={() => setConfirm(false)}
          footer={
            <>
              <Button kind="secondary" onClick={() => setConfirm(false)}>
                Periksa Lagi
              </Button>
              <Button onClick={finalize}>Ya, Simpan Final</Button>
            </>
          }
        >
          <p className="muted-p">
            Nilai untuk <strong>{r.name}</strong> akan disimpan sebagai final dengan total{' '}
            <strong>{total}</strong> dan keputusan <strong>{decision}</strong>. Penilaian tidak
            dapat diubah setelah disimpan.
          </p>
        </Modal>
      )}
    </AdminShell>
  )
}

export function ExRiwayatScreen() {
  const { data, session } = useApp()
  const loading = useLoading()
  const [view, setView] = useState<ExamResult | null>(null)
  const mine = new Set(myExams(data, session!.id).map((e) => e.id))
  const rows = data.results
    .filter((r) => mine.has(r.examId))
    .sort((a, b) => b.at.localeCompare(a.at))
  return (
    <AdminShell title="Riwayat Penilaian" crumb="Riwayat">
      <section className="content-card">
        {loading ? (
          <TableSkeleton cols={5} />
        ) : rows.length === 0 ? (
          <EmptyState icon="file" text="Belum ada penilaian yang selesai." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>TANGGAL</th>
                  <th>PESERTA</th>
                  <th>UJIAN</th>
                  <th>NILAI</th>
                  <th>HASIL</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.id}>
                    <td>{fmtDate(x.at)}</td>
                    <td>
                      <strong>{reg(data, x.regId)?.name}</strong>
                    </td>
                    <td>{data.exams.find((e) => e.id === x.examId)?.kind}</td>
                    <td>{x.total}</td>
                    <td>
                      <ResultBadge r={x} />
                    </td>
                    <td>
                      <button className="text-action" onClick={() => setView(x)}>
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
      {view && <ResultDetailModal res={view} onClose={() => setView(null)} />}
    </AdminShell>
  )
}

export { isoToDate }
