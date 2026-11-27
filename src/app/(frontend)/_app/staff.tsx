'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AdminShell } from './admin'
import { BarChart } from './charts'
import {
  Button,
  EmptyState,
  Field,
  Icon,
  Modal,
  StatCard,
  StatusBadge,
  TableSkeleton,
  copyText,
  csvEscape,
  downloadFile,
  initialsOf,
  useLoading,
  useToast,
} from './ui'
import {
  BLN,
  HARI,
  accountName,
  activityStatus,
  attendanceOf,
  examAttendanceOf,
  catOf,
  dateToISO,
  fmtDate,
  fmtDateTime,
  isCheckedIn,
  isoToDate,
  needsMurajaah,
  statusTone,
  todayISO,
  uid,
  useApp,
  visibleActivities,
  visibleSantri,
  type Activity,
  type Attend,
  type Registrant,
} from './store'

// ================= 2.5 CHECK-IN =================
type CheckMode = 'idle' | 'found' | 'notfound' | 'unreadable'

export function CheckinScreen() {
  const { data, session, update, go } = useApp()
  const toast = useToast()
  const loading = useLoading()
  const [q, setQ] = useState('')
  const [qerr, setQerr] = useState('')
  const [mode, setMode] = useState<CheckMode>('idle')
  const [found, setFound] = useState<Registrant | null>(null)
  const [cam, setCam] = useState<'off' | 'on'>('off')
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const stop = () => {
    window.clearInterval(timer.current)
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setCam('off')
  }
  useEffect(() => stop, [])

  const lookup = (raw: string) => {
    const v = raw.trim().toLowerCase()
    const r = data.registrants.find((x) => x.regNo.toLowerCase() === v || x.nik === raw.trim())
    if (r) {
      setFound(r)
      setMode('found')
    } else {
      setFound(null)
      setMode('notfound')
    }
  }
  const submit = () => {
    if (!q.trim()) return setQerr('Masukkan nomor pendaftaran atau NIK.')
    setQerr('')
    lookup(q)
  }
  const startCam = async () => {
    setQerr('')
    const BD = (
      window as unknown as {
        BarcodeDetector?: new (o: object) => {
          detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]>
        }
      }
    ).BarcodeDetector
    if (!navigator.mediaDevices?.getUserMedia || !BD) {
      setFound(null)
      setMode('unreadable')
      return toast('Pemindai QR tidak didukung di peramban ini. Gunakan input manual.', 'error')
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      })
      streamRef.current = stream
      setCam('on')
      setMode('idle')
      await new Promise((r) => setTimeout(r, 50))
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      const det = new BD({ formats: ['qr_code'] })
      timer.current = window.setInterval(async () => {
        if (!videoRef.current) return
        try {
          const res = await det.detect(videoRef.current)
          if (res[0]) {
            stop()
            setQ(res[0].rawValue)
            lookup(res[0].rawValue)
          }
        } catch {
          /* abaikan frame gagal */
        }
      }, 400)
    } catch {
      stop()
      setFound(null)
      setMode('unreadable')
      toast('Kamera tidak dapat diakses.', 'error')
    }
  }

  const checked = found ? data.checkins.find((c) => c.regId === found.id) : undefined
  const pay = found
    ? found.status === 'Terverifikasi'
      ? 'lunas'
      : found.status === 'Menunggu Verifikasi'
        ? 'menunggu'
        : 'belum'
    : null
  const doCheckin = () => {
    if (!found) return
    update((d) => ({
      ...d,
      checkins: [
        ...d.checkins,
        {
          id: uid('c'),
          regId: found.id,
          at: new Date().toISOString(),
          by: session?.name ?? 'Admin',
        },
      ],
    }))
    toast(`${found.name} berhasil check-in.`)
  }
  const history = [...data.checkins].reverse().slice(0, 8)
  const regOf = (id: string) => data.registrants.find((r) => r.id === id)

  return (
    <AdminShell title="Check-In Pengurus" crumb="Check-In">
      <div className="admin-grid">
        <section className="content-card span-5">
          <div className="card-heading">
            <div>
              <span className="overline">PEMINDAI</span>
              <h2>Pindai QR Pendaftaran</h2>
            </div>
            <div className="soft-icon">
              <Icon name="scan" />
            </div>
          </div>
          <div className={`scan-box ${mode === 'unreadable' ? 'bad' : ''}`}>
            <i className="c tl" />
            <i className="c tr" />
            <i className="c bl" />
            <i className="c br" />
            {cam === 'on' ? (
              <video ref={videoRef} muted playsInline />
            ) : (
              <div className="scan-ph">
                <Icon name={mode === 'unreadable' ? 'alert' : 'scan'} size={38} />
                <strong>
                  {mode === 'unreadable' ? 'QR tidak terbaca' : 'Arahkan QR ke kamera'}
                </strong>
                <small>
                  {mode === 'unreadable'
                    ? 'Pastikan kode terlihat jelas dan kamera diizinkan, atau gunakan input manual.'
                    : 'Kamera belum aktif'}
                </small>
              </div>
            )}
          </div>
          <div className="scan-actions">
            {cam === 'off' ? (
              <Button icon="scan" onClick={startCam}>
                {mode === 'unreadable' ? 'Coba Lagi' : 'Aktifkan Kamera'}
              </Button>
            ) : (
              <Button kind="secondary" onClick={stop}>
                Matikan Kamera
              </Button>
            )}
          </div>
          <div className="or-line">
            <span>atau input manual</span>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              submit()
            }}
          >
            <Field label="NOMOR PENDAFTARAN / NIK" error={qerr}>
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                  setQerr('')
                }}
                placeholder="Contoh: REG-2026-0001"
              />
            </Field>
            <Button type="submit" className="full" icon="search">
              Cek Pendaftaran
            </Button>
          </form>
        </section>

        <section className="content-card span-7">
          <div className="card-heading">
            <div>
              <span className="overline">HASIL PENGECEKAN</span>
              <h2>Data Mahasantri</h2>
            </div>
          </div>
          {mode === 'idle' && (
            <EmptyState
              icon="scan"
              text="Pindai QR atau masukkan nomor pendaftaran untuk menampilkan data."
            />
          )}
          {mode === 'unreadable' && (
            <div className="check-result">
              <div className="pay-badge bad">
                <Icon name="alert" size={26} />
                QR TIDAK TERBACA
              </div>
              <p className="muted-p">
                Kode tidak dapat dibaca. Periksa pencahayaan atau masukkan nomor pendaftaran secara
                manual.
              </p>
            </div>
          )}
          {mode === 'notfound' && (
            <div className="check-result">
              <div className="pay-badge bad">
                <Icon name="alert" size={26} />
                DATA TIDAK DITEMUKAN
              </div>
              <p className="muted-p">Nomor pendaftaran atau NIK "{q}" tidak terdaftar.</p>
            </div>
          )}
          {mode === 'found' && found && (
            <div className="check-result">
              <div className="mhs-card">
                <div className="avatar large big">{initialsOf(found.name)}</div>
                <div className="mhs-info">
                  <strong>{found.name}</strong>
                  <span>
                    Mahasantri {catOf(found)} • Jalur {found.track}
                  </span>
                  <small>{found.regNo}</small>
                </div>
                <div className="qr-ph">QR Code Validasi Mahasantri</div>
              </div>
              <div
                className={`pay-badge ${pay === 'lunas' ? 'ok' : pay === 'menunggu' ? 'wait' : 'bad'}`}
              >
                <Icon
                  name={pay === 'lunas' ? 'check' : pay === 'menunggu' ? 'clock' : 'alert'}
                  size={26}
                />
                {pay === 'lunas'
                  ? 'LUNAS'
                  : pay === 'menunggu'
                    ? 'MENUNGGU VERIFIKASI'
                    : found.status === 'Ditolak'
                      ? 'PENDAFTARAN DITOLAK'
                      : 'BELUM LUNAS'}
              </div>
              {checked && (
                <div className="notice ok">
                  <Icon name="check" />
                  <p>
                    Sudah check-in pada {fmtDateTime(checked.at)} oleh {checked.by}.
                  </p>
                </div>
              )}
              {!checked && pay !== 'lunas' && (
                <div className="notice error" style={{ margin: 0 }}>
                  <Icon name="alert" />
                  <p>Check-in hanya dapat dilakukan setelah pembayaran terverifikasi.</p>
                </div>
              )}
              <div className="reg-actions" style={{ justifyContent: 'flex-start', marginTop: 4 }}>
                <Button icon="check" disabled={pay !== 'lunas' || !!checked} onClick={doCheckin}>
                  Check-In Sekarang
                </Button>
                <Button
                  kind="secondary"
                  icon="card"
                  onClick={() => go({ name: 'detail', id: found.id, from: { name: 'checkin' } })}
                >
                  Lihat Pembayaran
                </Button>
              </div>
            </div>
          )}
        </section>

        <section className="content-card span-12">
          <div className="card-heading">
            <div>
              <span className="overline">RIWAYAT</span>
              <h2>Check-In Terbaru</h2>
            </div>
          </div>
          {loading ? (
            <TableSkeleton cols={5} />
          ) : history.length === 0 ? (
            <EmptyState text="Belum ada check-in." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>WAKTU</th>
                    <th>NAMA</th>
                    <th>KATEGORI</th>
                    <th>NO. PENDAFTARAN</th>
                    <th>PETUGAS</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((c) => {
                    const r = regOf(c.regId)
                    return (
                      <tr key={c.id}>
                        <td>{fmtDateTime(c.at)}</td>
                        <td>
                          <strong>{r?.name ?? '—'}</strong>
                        </td>
                        <td>{r ? catOf(r) : '—'}</td>
                        <td>{r?.regNo ?? '—'}</td>
                        <td>{c.by}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  )
}

// ================= 3.1 KEGIATAN =================
const emptyAct = {
  name: '',
  type: 'Kegiatan' as Activity['type'],
  date: '',
  time: '',
  place: '',
  picId: '',
  quota: '',
  participants: [] as string[],
}

export function ActivitiesScreen() {
  const { data, session, role, update, go } = useApp()
  const toast = useToast()
  const loading = useLoading()
  const [view, setView] = useState<'list' | 'week'>('list')
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [st, setSt] = useState('')
  const [modal, setModal] = useState<null | {
    id?: string
    v: typeof emptyAct
    e: Record<string, string>
  }>(null)
  const [del, setDel] = useState<Activity | null>(null)
  const [week, setWeek] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
    d.setHours(0, 0, 0, 0)
    return d
  })

  const mine = visibleActivities(data, session)
  const rows = mine
    .filter(
      (a) =>
        (!type || a.type === type) &&
        (!st || activityStatus(a).label === st) &&
        (!q || [a.name, a.place].some((x) => x.toLowerCase().includes(q.toLowerCase()))),
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
  const staff = data.accounts.filter((a) => a.role === 'admin' || a.role === 'musyrifah')
  const santri = visibleSantri(data, session)

  const openNew = () =>
    setModal({ v: { ...emptyAct, picId: role === 'musyrifah' ? session!.id : '' }, e: {} })
  const openEdit = (a: Activity) =>
    setModal({
      id: a.id,
      v: {
        name: a.name,
        type: a.type,
        date: a.date,
        time: a.time,
        place: a.place,
        picId: a.picId,
        quota: a.quota === null ? '' : String(a.quota),
        participants: a.participants,
      },
      e: {},
    })
  const save = () => {
    if (!modal) return
    const { v, id } = modal
    const e: Record<string, string> = {}
    if (v.name.trim().length < 3) e.name = 'Nama kegiatan wajib diisi.'
    if (!v.date) e.date = 'Tanggal wajib diisi.'
    if (!v.time) e.time = 'Jam wajib diisi.'
    if (!v.place.trim()) e.place = 'Tempat wajib diisi.'
    if (!v.picId) e.picId = 'Pilih penanggung jawab.'
    if (v.quota && (!/^\d+$/.test(v.quota) || Number(v.quota) < 1)) e.quota = 'Isi angka bulat ≥ 1.'
    else if (v.quota && v.participants.length > Number(v.quota))
      e.quota = `Peserta (${v.participants.length}) melebihi kuota.`
    if (Object.keys(e).length) return setModal({ ...modal, e })
    const base = {
      name: v.name.trim(),
      type: v.type,
      date: v.date,
      time: v.time,
      place: v.place.trim(),
      picId: v.picId,
      quota: v.quota ? Number(v.quota) : null,
      participants: v.participants,
    }
    update((d) => ({
      ...d,
      activities: id
        ? d.activities.map((a) =>
          a.id === id
            ? {
              ...a,
              ...base,
              attendance: Object.fromEntries(
                Object.entries(a.attendance).filter(([k]) => base.participants.includes(k)),
              ),
            }
            : a,
        )
        : [...d.activities, { id: uid('k'), ...base, attendance: {}, note: '' }],
    }))
    toast(id ? 'Kegiatan diperbarui.' : 'Kegiatan ditambahkan.')
    setModal(null)
  }
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(week)
    d.setDate(d.getDate() + i)
    return d
  })

  return (
    <AdminShell
      title="Kegiatan & Mentoring"
      crumb="Kegiatan & Mentoring"
      actions={
        <>
          <div className="seg">
            <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}>
              Daftar
            </button>
            <button className={view === 'week' ? 'on' : ''} onClick={() => setView('week')}>
              Kalender Mingguan
            </button>
          </div>
          <Button icon="plus" onClick={openNew}>
            Tambah Kegiatan
          </Button>
        </>
      }
    >
      <section className="content-card">
        {view === 'list' && (
          <div className="filter-bar">
            <div className="search wide">
              <Icon name="search" size={16} />
              <input
                placeholder="Cari nama kegiatan atau tempat..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <select
              className="filter-select"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="">Semua jenis</option>
              <option>Kegiatan</option>
              <option>Mentoring</option>
            </select>
            <select className="filter-select" value={st} onChange={(e) => setSt(e.target.value)}>
              <option value="">Semua status</option>
              <option>Terjadwal</option>
              <option>Hari Ini</option>
              <option>Selesai</option>
            </select>
          </div>
        )}
        {view === 'list' ? (
          loading ? (
            <TableSkeleton cols={6} />
          ) : rows.length === 0 ? (
            <EmptyState
              icon="event"
              text={
                mine.length
                  ? 'Tidak ada kegiatan yang cocok dengan filter.'
                  : 'Belum ada kegiatan atau mentoring.'
              }
              action={
                !mine.length ? (
                  <Button kind="secondary" icon="plus" onClick={openNew}>
                    Tambah Kegiatan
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
                    <th>JENIS</th>
                    <th>JADWAL</th>
                    <th>PENANGGUNG JAWAB</th>
                    <th>PESERTA</th>
                    <th>STATUS</th>
                    <th>AKSI</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((a) => {
                    const s = activityStatus(a)
                    return (
                      <tr key={a.id}>
                        <td>
                          <strong>{a.name}</strong>
                          <br />
                          <small className="muted-s">{a.place}</small>
                        </td>
                        <td>
                          <StatusBadge tone={a.type === 'Mentoring' ? 'success' : 'info'}>
                            {a.type}
                          </StatusBadge>
                        </td>
                        <td>
                          {fmtDate(a.date)}
                          <br />
                          <small className="muted-s">{a.time} WIB</small>
                        </td>
                        <td>{accountName(data, a.picId)}</td>
                        <td>
                          {a.participants.length}
                          {a.quota ? ` / ${a.quota}` : ''}
                        </td>
                        <td>
                          <StatusBadge tone={s.tone}>{s.label}</StatusBadge>
                        </td>
                        <td>
                          <div className="row-actions">
                            <button
                              className="text-action"
                              onClick={() =>
                                go({ name: 'rekap', id: a.id, from: { name: 'activities' } })
                              }
                            >
                              <Icon name="list" size={15} />
                              Rekap
                            </button>
                            <button className="text-action" onClick={() => openEdit(a)}>
                              <Icon name="edit" size={15} />
                              Ubah
                            </button>
                            <button className="text-action danger" onClick={() => setDel(a)}>
                              <Icon name="trash" size={15} />
                              Hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div>
            <div className="week-head">
              <Button
                kind="secondary"
                onClick={() =>
                  setWeek((w) => {
                    const d = new Date(w)
                    d.setDate(d.getDate() - 7)
                    return d
                  })
                }
              >
                ← Sebelumnya
              </Button>
              <strong>
                {fmtDate(dateToISO(days[0]))} – {fmtDate(dateToISO(days[6]))}
              </strong>
              <div className="wave-actions">
                <Button
                  kind="ghost"
                  onClick={() => {
                    const d = new Date()
                    d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
                    d.setHours(0, 0, 0, 0)
                    setWeek(d)
                  }}
                >
                  Minggu Ini
                </Button>
                <Button
                  kind="secondary"
                  onClick={() =>
                    setWeek((w) => {
                      const d = new Date(w)
                      d.setDate(d.getDate() + 7)
                      return d
                    })
                  }
                >
                  Berikutnya →
                </Button>
              </div>
            </div>
            <div className="week-grid">
              {days.map((d, i) => {
                const iso = dateToISO(d)
                const ev = mine
                  .filter((a) => a.date === iso)
                  .sort((a, b) => a.time.localeCompare(b.time))
                return (
                  <div key={iso} className={`week-col ${iso === todayISO() ? 'today' : ''}`}>
                    <div className="week-day">
                      <small>{HARI[i]}</small>
                      <strong>
                        {d.getDate()} {BLN[d.getMonth()]}
                      </strong>
                    </div>
                    {ev.length === 0 ? (
                      <span className="week-empty">Tidak ada jadwal</span>
                    ) : (
                      ev.map((a) => (
                        <button
                          key={a.id}
                          className={`week-ev ${a.type === 'Mentoring' ? 'mentor' : ''}`}
                          onClick={() => openEdit(a)}
                        >
                          <small>
                            {a.time} • {a.type}
                          </small>
                          <strong>{a.name}</strong>
                        </button>
                      ))
                    )}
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
          title={modal.id ? 'Ubah Kegiatan' : 'Tambah Kegiatan'}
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
                <Field label="NAMA KEGIATAN *" error={e.name}>
                  <input
                    value={v.name}
                    onChange={(x) => set('name', x.target.value)}
                    placeholder="Contoh: Kajian Kitab Kuning / Tahsin"
                  />
                </Field>
                <Field label="JENIS *">
                  <select value={v.type} onChange={(x) => set('type', x.target.value)}>
                    <option>Kegiatan</option>
                    <option>Mentoring</option>
                  </select>
                </Field>
                <Field label="TANGGAL *" error={e.date}>
                  <input type="date" value={v.date} onChange={(x) => set('date', x.target.value)} />
                </Field>
                <Field label="JAM *" error={e.time}>
                  <input type="time" value={v.time} onChange={(x) => set('time', x.target.value)} />
                </Field>
                <Field label="TEMPAT *" error={e.place}>
                  <input
                    value={v.place}
                    onChange={(x) => set('place', x.target.value)}
                    placeholder="Contoh: Masjid Ma'had / Aula Lt. 2"
                  />
                </Field>
                <Field label="MUSYRIF / MENTOR *" error={e.picId}>
                  <select
                    value={v.picId}
                    disabled={role === 'musyrifah'}
                    onChange={(x) => set('picId', x.target.value)}
                  >
                    <option value="">Pilih penanggung jawab</option>
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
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
        </Modal>
      )}
      {del && (
        <Modal
          title="Hapus Kegiatan"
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
                    activities: d.activities.filter((a) => a.id !== del.id),
                  }))
                  setDel(null)
                  toast('Kegiatan dihapus.')
                }}
              >
                Ya, Hapus
              </Button>
            </>
          }
        >
          <p className="muted-p">Kegiatan "{del.name}" beserta data kehadirannya akan dihapus.</p>
        </Modal>
      )}
    </AdminShell>
  )
}

// ================= 3.3 REKAP =================
export function RekapTabs({ active }: { active: 'rekap' | 'recap' | 'trackRecord' }) {
  const { go, role } = useApp()
  return (
    <div className="seg">
      <button className={active === 'rekap' ? 'on' : ''} onClick={() => go('rekap')}>
        Rekap Kehadiran
      </button>
      {role === 'admin' && (
        <button className={active === 'recap' ? 'on' : ''} onClick={() => go('recap')}>
          Ringkasan KPI
        </button>
      )}
      <button className={active === 'trackRecord' ? 'on' : ''} onClick={() => go('trackRecord')}>
        Track Record
      </button>
    </div>
  )
}

const ATT: Attend[] = ['Hadir', 'Izin', 'Sakit', 'Alpa']
const attTone = (a?: Attend) =>
  a === 'Hadir' ? 'success' : a === 'Alpa' ? 'error' : a ? 'warning' : 'neutral'

export function RekapScreen() {
  const { data, session, role, route, update } = useApp()
  const toast = useToast()
  const loading = useLoading()
  const [tab, setTab] = useState<'act' | 'mhs'>('act')
  const acts = visibleActivities(data, session).sort((a, b) => b.date.localeCompare(a.date))
  const santri = visibleSantri(data, session)
  const [actId, setActId] = useState(
    route.id && acts.some((a) => a.id === route.id) ? route.id : (acts[0]?.id ?? ''),
  )
  const [mhsId, setMhsId] = useState(santri[0]?.id ?? '')
  const act = acts.find((a) => a.id === actId)
  const [note, setNote] = useState(act?.note ?? '')
  useEffect(() => setNote(act?.note ?? ''), [actId]) // eslint-disable-line react-hooks/exhaustive-deps
  const peserta = act
    ? (act.participants
      .map((id) => data.registrants.find((r) => r.id === id))
      .filter(Boolean) as Registrant[])
    : []
  const hadir = act ? peserta.filter((p) => act.attendance[p.id] === 'Hadir').length : 0
  const pct = peserta.length ? Math.round((hadir / peserta.length) * 100) : 0
  const setAtt = (rid: string, v: Attend | '') =>
    update((d) => ({
      ...d,
      activities: d.activities.map((a) => {
        if (a.id !== actId) return a
        const at = { ...a.attendance }
        if (v) at[rid] = v
        else delete at[rid]
        return { ...a, attendance: at }
      }),
    }))

  const exportAct = () =>
    act &&
    downloadFile(
      `rekap_${act.name}.csv`,
      '\ufeff' +
      [
        'Nama,Kategori,Kehadiran',
        ...peserta.map((p) =>
          [p.name, catOf(p), act.attendance[p.id] ?? 'Belum dicatat'].map(csvEscape).join(','),
        ),
      ].join('\n'),
    )
  const m = santri.find((s) => s.id === mhsId)
  const mActs = m
    ? data.activities
      .filter((a) => a.participants.includes(m.id))
      .sort((a, b) => b.date.localeCompare(a.date))
    : []
  const att = m ? attendanceOf(data, m.id) : null
  const exAtt = m ? examAttendanceOf(data, m.id) : null
  const year = new Date().getFullYear()
  const monthly = BLN.map((l, i) => {
    const list = mActs.filter(
      (a) =>
        a.attendance[m!.id] &&
        isoToDate(a.date).getMonth() === i &&
        isoToDate(a.date).getFullYear() === year,
    )
    return {
      label: l,
      value: list.length
        ? Math.round(
          (list.filter((a) => a.attendance[m!.id] === 'Hadir').length / list.length) * 100,
        )
        : null,
    }
  })
  const exportMhs = () =>
    m &&
    downloadFile(
      `rekap_${m.name}.csv`,
      '\ufeff' +
      [
        'Tanggal,Kegiatan,Jenis,Kehadiran',
        ...mActs.map((a) =>
          [a.date, a.name, a.type, a.attendance[m.id] ?? 'Belum dicatat']
            .map(csvEscape)
            .join(','),
        ),
      ].join('\n'),
    )

  return (
    <AdminShell
      title="Rekap Kehadiran"
      crumb="Rekap & Track Record"
      showBack={!!route.from}
      actions={<RekapTabs active="rekap" />}
    >
      <div className="role-note">
        <Icon name="user" size={16} />
        {role === 'musyrifah'
          ? 'Tampilan Musyrifah: hanya kegiatan dan mahasantri binaan Anda.'
          : 'Tampilan Admin: seluruh kegiatan dan mahasantri.'}
      </div>
      <section className="content-card">
        <div className="tabs">
          <button className={tab === 'act' ? 'on' : ''} onClick={() => setTab('act')}>
            Per Kegiatan
          </button>
          <button className={tab === 'mhs' ? 'on' : ''} onClick={() => setTab('mhs')}>
            Per Mahasantri
          </button>
        </div>
        {loading ? (
          <TableSkeleton cols={4} />
        ) : tab === 'act' ? (
          acts.length === 0 ? (
            <EmptyState icon="event" text="Belum ada kegiatan untuk direkap." />
          ) : (
            <>
              <div className="filter-bar">
                <select
                  className="filter-select grow"
                  value={actId}
                  onChange={(e) => setActId(e.target.value)}
                  aria-label="Pilih kegiatan"
                >
                  {acts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} — {fmtDate(a.date)}
                    </option>
                  ))}
                </select>
                <Button kind="secondary" icon="download" onClick={exportAct}>
                  Ekspor CSV
                </Button>
              </div>
              <div className="summary-grid">
                <StatCard label="PESERTA" value={peserta.length} icon="users" />
                <StatCard label="HADIR" value={hadir} icon="check" />
                <StatCard label="PERSENTASE KEHADIRAN" value={`${pct}%`} icon="chart" />
              </div>
              {peserta.length === 0 ? (
                <EmptyState text="Kegiatan ini belum memiliki peserta." />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>NAMA</th>
                        <th>NIM</th>
                        <th>KATEGORI</th>
                        <th>KEHADIRAN</th>
                        <th>CATAT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {peserta.map((p) => (
                        <tr key={p.id}>
                          <td>
                            <button
                              type="button"
                              onClick={() => {
                                setMhsId(p.id)
                                setTab('mhs')
                              }}
                              style={{
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                textAlign: 'left',
                                cursor: 'pointer',
                                color: '#135438',
                                fontWeight: 700,
                                textDecoration: 'underline',
                                fontSize: '0.9rem',
                              }}
                              title="Klik nama untuk melihat rekap kehadiran santri ini"
                            >
                              {p.name}
                            </button>
                          </td>
                          <td>
                            <code
                              style={{
                                fontSize: '0.82rem',
                                background: '#f0f5f2',
                                padding: '2px 6px',
                                borderRadius: 4,
                                color: '#2d4b3b',
                              }}
                            >
                              {p.nim || '—'}
                            </code>
                          </td>
                          <td>{catOf(p)}</td>
                          <td>
                            <StatusBadge tone={attTone(act?.attendance[p.id])}>
                              {act?.attendance[p.id] ?? 'Belum dicatat'}
                            </StatusBadge>
                          </td>
                          <td>
                            <select
                              className="cell-select"
                              value={act?.attendance[p.id] ?? ''}
                              onChange={(e) => setAtt(p.id, e.target.value as Attend | '')}
                              aria-label={`Kehadiran ${p.name}`}
                            >
                              <option value="">Belum dicatat</option>
                              {ATT.map((a) => (
                                <option key={a}>{a}</option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="notes-actions" style={{ marginTop: 18 }}>
                <Field label="CATATAN KEGIATAN">
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Catatan pelaksanaan (opsional)"
                  />
                </Field>
                <div>
                  <Button
                    icon="check"
                    onClick={() => {
                      update((d) => ({
                        ...d,
                        activities: d.activities.map((a) => (a.id === actId ? { ...a, note } : a)),
                      }))
                      toast('Catatan disimpan.')
                    }}
                  >
                    Simpan Catatan
                  </Button>
                </div>
              </div>
            </>
          )
        ) : santri.length === 0 ? (
          <EmptyState icon="users" text="Belum ada mahasantri aktif untuk direkap." />
        ) : (
          <>
            <div className="filter-bar">
              <select
                className="filter-select grow"
                value={mhsId}
                onChange={(e) => setMhsId(e.target.value)}
                aria-label="Pilih mahasantri"
              >
                {santri.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <Button kind="secondary" icon="download" onClick={exportMhs}>
                Ekspor CSV
              </Button>
            </div>
            {m && att && (
              <>
                <div className="mhs-card flat">
                  <div className="avatar large big">{initialsOf(m.name)}</div>
                  <div className="mhs-info">
                    <strong>{m.name}</strong>
                    <span>
                      Mahasantri {catOf(m)} • {m.nim ? `NIM: ${m.nim} • ` : ''}{m.regNo}
                    </span>
                    <small>Binaan: {accountName(data, data.groups[m.id] ?? '')}</small>
                  </div>
                  <div className="kpi-mini">
                    <strong>{att.pct === null ? '—' : `${att.pct}%`}</strong>
                    <small>
                      kehadiran ({att.hadir}/{att.recorded})
                    </small>
                    {exAtt && exAtt.recorded > 0 && (
                      <small>
                        Ujian: hadir {exAtt.hadir}/{exAtt.recorded}
                      </small>
                    )}
                  </div>
                </div>
                <h3 className="sub-h">Kehadiran Bulanan {year}</h3>
                <BarChart data={monthly} max={100} unit="%" />
                <h3 className="sub-h">Kehadiran dan Mentoring</h3>
                {mActs.length === 0 ? (
                  <EmptyState text="Mahasantri belum terdaftar pada kegiatan apa pun." />
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>TANGGAL</th>
                          <th>KEGIATAN</th>
                          <th>JENIS</th>
                          <th>KEHADIRAN</th>
                        </tr>
                      </thead>
                      <tbody>
                        {mActs.map((a) => (
                          <tr key={a.id}>
                            <td>{fmtDate(a.date)}</td>
                            <td>
                              <strong>{a.name}</strong>
                            </td>
                            <td>{a.type}</td>
                            <td>
                              <StatusBadge tone={attTone(a.attendance[m.id])}>
                                {a.attendance[m.id] ?? 'Belum dicatat'}
                              </StatusBadge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </section>
    </AdminShell>
  )
}

// ================= Dashboard Musyrifah =================
export function StaffDashboard() {
  const { data, session, go } = useApp()
  const santri = visibleSantri(data, session)
  const today = visibleActivities(data, session).filter((a) => a.date === todayISO())
  return (
    <AdminShell
      title="Dashboard"
      crumb="Dashboard"
      actions={
        <Button icon="plus" onClick={() => go('activities')}>
          Kelola Kegiatan
        </Button>
      }
    >
      <div className="summary-grid">
        <StatCard label="MAHASANTRI BINAAN" value={santri.length} icon="users" />
        <StatCard
          label="PERLU MURAJAAH"
          value={santri.filter((s) => needsMurajaah(data, s.id)).length}
          icon="book"
          warm
        />
        <StatCard label="KEGIATAN HARI INI" value={today.length} icon="event" />
      </div>
      <div className="admin-grid">
        <section className="content-card span-7">
          <div className="card-heading">
            <div>
              <span className="overline">HARI INI</span>
              <h2>Kegiatan Hari Ini</h2>
            </div>
            <Button kind="ghost" onClick={() => go('activities')}>
              Lihat Semua
            </Button>
          </div>
          {today.length === 0 ? (
            <EmptyState icon="event" text="Tidak ada kegiatan hari ini." />
          ) : (
            today.map((a) => (
              <div key={a.id} className="today-row">
                <div>
                  <strong>{a.name}</strong>
                  <small>
                    {a.time} WIB • {a.place}
                  </small>
                </div>
                <Button
                  kind="secondary"
                  onClick={() => go({ name: 'rekap', id: a.id, from: { name: 'dashboard' } })}
                >
                  Catat Kehadiran
                </Button>
              </div>
            ))
          )}
        </section>
        <section className="content-card span-5">
          <div className="card-heading">
            <div>
              <span className="overline">PINTASAN</span>
              <h2>Menu Cepat</h2>
            </div>
          </div>
          <div className="quick-grid">
            <Button kind="secondary" icon="book" onClick={() => go('hafalan')}>
              Hafalan
            </Button>
            <Button kind="secondary" icon="chart" onClick={() => go('rekap')}>
              Rekap
            </Button>
            <Button kind="secondary" icon="event" onClick={() => go('activities')}>
              Kegiatan
            </Button>
          </div>
        </section>
      </div>
    </AdminShell>
  )
}

// ================= Versi 2 / 3 (placeholder) =================
export function VersiScreen() {
  const [v, setV] = useState<2 | 3>(2)
  const { go } = useApp()
  const blocks = useMemo(() => [1, 2, 3], [])
  return (
    <AdminShell
      title={`Versi ${v}`}
      crumb="Pengaturan / Versi 2 & 3"
      showBack
      actions={
        <div className="seg">
          <button className={v === 2 ? 'on' : ''} onClick={() => setV(2)}>
            Versi 2
          </button>
          <button className={v === 3 ? 'on' : ''} onClick={() => setV(3)}>
            Versi 3
          </button>
        </div>
      }
    >
      <div className="notice info" style={{ marginBottom: 18 }}>
        <Icon name="alert" />
        <p>
          [TEMPEL ISI SRS VERSI {v} DI SINI] — layar ini akan diganti setelah rincian SRS tersedia.
        </p>
      </div>
      <div className="admin-grid">
        {blocks.map((b) => (
          <section key={b} className="content-card span-4">
            <div className="card-heading">
              <div>
                <span className="overline">VERSI {v}</span>
                <h2>[JUDUL FITUR {b}]</h2>
              </div>
              <StatusBadge tone="neutral">Belum dirinci</StatusBadge>
            </div>
            <p className="muted-p">[DESKRIPSI FITUR DARI SRS VERSI {v}]</p>
            <div className="skel-lines">
              <i />
              <i />
              <i />
            </div>
          </section>
        ))}
      </div>
      <div className="form-footer">
        <Button kind="secondary" onClick={() => go('settings')}>
          Kembali ke Pengaturan
        </Button>
      </div>
    </AdminShell>
  )
}

export { copyText, statusTone, isCheckedIn }
