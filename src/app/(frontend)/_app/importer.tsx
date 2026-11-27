'use client'
import { useMemo, useRef, useState } from 'react'
import { AdminShell, ImportTabs } from './admin'
import { Button, Field, Icon, StatCard, StatusBadge, csvEscape, downloadFile, useToast } from './ui'
import { useApp, validateNew, type NewRegistrant } from './store'

type Key = 'name' | 'nik' | 'email' | 'gender' | 'kind' | 'contact' | 'track' | 'origin'
const COLS: { key: Key; label: string; req: boolean; alias: string[] }[] = [
  {
    key: 'name',
    label: 'Nama Lengkap',
    req: true,
    alias: ['nama', 'namalengkap', 'name', 'namapendaftar'],
  },
  { key: 'nik', label: 'NIK', req: true, alias: ['nik', 'nomorinduk', 'nomornik', 'noktp', 'ktp'] },
  {
    key: 'email',
    label: 'Email',
    req: true,
    alias: ['email', 'emailaktif', 'alamatemail', 'surel', 'mail'],
  },
  {
    key: 'gender',
    label: 'Jenis Kelamin',
    req: true,
    alias: ['jeniskelamin', 'jk', 'gender', 'kelamin'],
  },
  {
    key: 'kind',
    label: 'Kategori (Baru/Lama)',
    req: true,
    alias: ['kategori', 'status', 'kategoridaftar', 'kategoripendaftaran'],
  },
  {
    key: 'contact',
    label: 'Kontak',
    req: true,
    alias: ['kontak', 'nomorkontak', 'hp', 'nohp', 'nomorhp', 'telepon', 'telp', 'wa'],
  },
  { key: 'track', label: 'Jalur', req: false, alias: ['jalur', 'jalurpendaftaran'] },
  {
    key: 'origin',
    label: 'Asal Rekomendasi',
    req: false,
    alias: ['asalrekomendasi', 'asal', 'rekomendasi'],
  },
]
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const MAX = 5 * 1024 * 1024

interface Issue {
  row: number
  col: string
  value: string
  msg: string
}

function parseGender(v: string): 'Putra' | 'Putri' | null {
  const s = norm(v)
  if (['l', 'lakilaki', 'laki', 'putra', 'pria', 'm', 'male'].includes(s)) return 'Putra'
  if (['p', 'perempuan', 'putri', 'wanita', 'f', 'female'].includes(s)) return 'Putri'
  return null
}
function parseKind(v: string): 'Baru' | 'Lama' | null {
  const s = norm(v).replace('mahasantri', '')
  return s === 'baru' ? 'Baru' : s === 'lama' ? 'Lama' : null
}

export function ImportScreen() {
  const { data, go, addRegistrants } = useApp()
  const toast = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [drag, setDrag] = useState(false)
  const [err, setErr] = useState('')
  const [fileName, setFileName] = useState('')
  const [headers, setHeaders] = useState<string[]>([])
  const [rows, setRows] = useState<string[][]>([])
  const [map, setMap] = useState<Record<Key, number>>({} as Record<Key, number>)
  const [waveId, setWaveId] = useState(
    (data.waves.find((w) => w.status === 'Aktif') ?? data.waves[0]).id,
  )
  const [imported, setImported] = useState(0)

  const readFile = async (f: File) => {
    setErr('')
    if (!/\.(csv|xlsx|xls)$/i.test(f.name)) return setErr('Format berkas harus CSV atau XLSX.')
    if (f.size > MAX) return setErr('Ukuran berkas melebihi 5 MB.')
    try {
      const XLSX = await import('xlsx')
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', raw: true })
      const ws = wb.Sheets[wb.SheetNames[0]]
      const all = (
        XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }) as unknown[][]
      ).map((r) => r.map((c) => String(c ?? '').trim()))
      const head = all[0] ?? []
      const body = all.slice(1).filter((r) => r.some((c) => c !== ''))
      if (!head.some((h) => h)) return setErr('Baris pertama berkas harus berisi nama kolom.')
      if (!body.length) return setErr('Berkas tidak berisi data.')
      const m = {} as Record<Key, number>
      COLS.forEach((c) => {
        m[c.key] = head.findIndex(
          (h, i) => c.alias.includes(norm(h)) && !Object.values(m).includes(i),
        )
      })
      setFileName(f.name)
      setHeaders(head)
      setRows(body)
      setMap(m)
      setStep(2)
    } catch {
      setErr('Berkas tidak dapat dibaca. Pastikan berkas CSV/XLSX valid.')
    }
  }

  const template = () =>
    downloadFile(
      'templat_impor_pendaftar.csv',
      '\ufeff' +
        [
          'Nama Lengkap',
          'NIK',
          'Email',
          'Jenis Kelamin',
          'Kategori',
          'Kontak',
          'Jalur',
          'Asal Rekomendasi',
        ].join(',') +
        '\n' +
        [
          '[NAMA PENDAFTAR]',
          '[NIK 16 DIGIT]',
          '[EMAIL AKTIF]',
          'Putra',
          'Baru',
          '08xxxxxxxxxx',
          'Reguler',
          '',
        ].join(',') +
        '\n',
    )

  const missing = COLS.filter((c) => c.req && (map[c.key] ?? -1) < 0)

  const result = useMemo(() => {
    if (step < 3) return { valid: [] as NewRegistrant[], issues: [] as Issue[] }
    const valid: NewRegistrant[] = []
    const issues: Issue[] = []
    const cell = (r: string[], k: Key) => (map[k] >= 0 ? (r[map[k]] ?? '') : '')
    rows.forEach((r, i) => {
      const rowNo = i + 2
      const local: Issue[] = []
      const gender = parseGender(cell(r, 'gender'))
      const kind = parseKind(cell(r, 'kind'))
      let track: 'Reguler' | 'MUI Jatim' = 'Reguler'
      const t = norm(cell(r, 'track'))
      if (t && !['reguler', 'umum'].includes(t)) {
        if (t.startsWith('mui')) track = 'MUI Jatim'
        else
          local.push({
            row: rowNo,
            col: 'Jalur',
            value: cell(r, 'track'),
            msg: 'Jalur harus Reguler atau MUI Jatim.',
          })
      }
      if (!gender)
        local.push({
          row: rowNo,
          col: 'Jenis Kelamin',
          value: cell(r, 'gender'),
          msg: 'Nilai tidak dikenali (gunakan Putra/Putri atau L/P).',
        })
      if (!kind)
        local.push({
          row: rowNo,
          col: 'Kategori',
          value: cell(r, 'kind'),
          msg: 'Kategori harus Baru atau Lama.',
        })
      let contact = cell(r, 'contact').replace(/[\s-]/g, '')
      if (/^8\d{7,12}$/.test(contact)) contact = '0' + contact // Excel menghapus angka 0 di depan
      const n: NewRegistrant = {
        name: cell(r, 'name'),
        nik: cell(r, 'nik').replace(/\s/g, ''),
        email: cell(r, 'email').trim(),
        gender: gender ?? 'Putra',
        kind: kind ?? 'Baru',
        contact,
        waveId,
        track,
        origin: cell(r, 'origin'),
        letter: '',
        source: 'Impor',
      }
      const v = validateNew(data, n, valid)
      const colMap: Record<string, [string, string]> = {
        name: ['Nama Lengkap', n.name],
        nik: ['NIK', n.nik],
        email: ['Email', n.email],
        contact: ['Kontak', n.contact],
        kind: ['Kategori', cell(r, 'kind')],
        origin: ['Asal Rekomendasi', n.origin ?? ''],
        track: ['Jalur', cell(r, 'track')],
        waveId: ['Gelombang', waveId],
      }
      Object.entries(v).forEach(([k, msg]) => {
        if (k === 'kind' && !kind) return
        const [col, value] = colMap[k] ?? [k, '']
        local.push({ row: rowNo, col, value, msg })
      })
      if (local.length) issues.push(...local)
      else valid.push(n)
    })
    return { valid, issues }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, rows, map, waveId])

  const errorRows = new Set(result.issues.map((i) => i.row)).size
  const errorReport = () =>
    downloadFile(
      'laporan_error_impor.csv',
      '\ufeff' +
        [
          'Baris,Kolom,Nilai,Pesan Error',
          ...result.issues.map((i) => [i.row, i.col, i.value, i.msg].map(csvEscape).join(',')),
        ].join('\n'),
    )

  const [importing, setImporting] = useState(false)
  const doImport = async () => {
    setImporting(true)
    const res = await addRegistrants(result.valid, 'import')
    setImporting(false)
    if (!res.ok) {
      const first = Object.entries(res.errors)[0]
      return toast(
        first
          ? `Baris data ${Number(first[0]) + 1} ditolak server: ${Object.values(first[1])[0]}`
          : (res.error ?? 'Impor gagal.'),
        'error',
      )
    }
    setImported(res.created.length)
    setStep(4)
    toast(`${res.created.length} baris berhasil diimpor.`)
  }
  const reset = () => {
    setStep(1)
    setFileName('')
    setRows([])
    setHeaders([])
    setErr('')
    if (inputRef.current) inputRef.current.value = ''
  }

  const steps = ['Unggah Berkas', 'Pencocokan Kolom', 'Validasi Data', 'Selesai']
  return (
    <AdminShell
      title={
        step === 1
          ? 'Impor Data Pendaftar'
          : step === 2
            ? 'Pencocokan Kolom'
            : step === 3
              ? 'Validasi Data Impor'
              : 'Impor Selesai'
      }
      crumb="Impor & Input Manual"
      actions={<ImportTabs active="import" />}
    >
      <div className="stepper">
        {steps.map((label, i) => {
          const n = i + 1
          const done = n < step || step === 4
          return (
            <div
              key={label}
              className={`step ${n === step && step !== 4 ? 'active' : ''} ${done ? 'done' : ''}`}
            >
              <div className="step-circle">{done ? <Icon name="check" size={15} /> : n}</div>
              <div>
                <small>LANGKAH {n}</small>
                <strong>{label}</strong>
              </div>
              {i < 3 && <div className="step-line" />}
            </div>
          )
        })}
      </div>

      {step === 1 && (
        <section className="content-card">
          <div className="card-heading">
            <div>
              <span className="overline">LANGKAH 1</span>
              <h2>Unggah Berkas CSV atau XLSX</h2>
            </div>
            <Button kind="ghost" icon="download" onClick={template}>
              Unduh Templat
            </Button>
          </div>
          <div
            className={`dropzone ${drag ? 'drag' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDrag(false)
              const f = e.dataTransfer.files[0]
              if (f) readFile(f)
            }}
          >
            <div className="file-big">
              <Icon name="upload" size={22} />
            </div>
            <strong>Seret berkas ke sini</strong>
            <small>atau</small>
            <Button kind="secondary" onClick={() => inputRef.current?.click()}>
              Pilih Berkas
            </Button>
            <small>CSV atau XLSX, maksimal 5 MB. Baris pertama berisi nama kolom.</small>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) readFile(f)
              }}
            />
          </div>
          {err && (
            <div className="notice error">
              <Icon name="alert" />
              <p>{err}</p>
            </div>
          )}
          <div className="form-footer">
            <Button kind="secondary" onClick={() => go('registrants')}>
              Kembali
            </Button>
            <Button disabled icon="arrow">
              Lanjut
            </Button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="content-card">
          <div className="file-banner">
            <div className="file-big">
              <Icon name="file" size={22} />
            </div>
            <div>
              <strong>{fileName}</strong>
              <span>
                {rows.length} baris data • {headers.length} kolom
              </span>
            </div>
            <StatusBadge>Berhasil Diunggah</StatusBadge>
            <Button kind="ghost" icon="download" onClick={template}>
              Unduh Templat
            </Button>
          </div>
          <div className="wave-pick">
            <Field label="GELOMBANG TUJUAN">
              <select value={waveId} onChange={(e) => setWaveId(e.target.value)}>
                {data.waves.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.status})
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="mapping-head">
            <span>KOLOM PADA SISTEM</span>
            <span>KOLOM PADA BERKAS</span>
          </div>
          <div className="mapping-list">
            {COLS.map((c) => (
              <div className="mapping-row" key={c.key}>
                <div>
                  <Icon name="file" size={16} />
                  <code>
                    {c.label}
                    {c.req ? ' *' : ''}
                  </code>
                  {(map[c.key] ?? -1) >= 0 && <small>Contoh: {rows[0]?.[map[c.key]] || '—'}</small>}
                </div>
                <div className="map-arrow">
                  <Icon name="arrow" />
                </div>
                <select
                  value={map[c.key] ?? -1}
                  onChange={(e) => setMap({ ...map, [c.key]: Number(e.target.value) })}
                  aria-label={c.label}
                >
                  <option value={-1}>{c.req ? '— Pilih kolom —' : 'Jangan diimpor'}</option>
                  {headers.map((h, i) => (
                    <option key={i} value={i}>
                      {h || `(Kolom ${i + 1})`}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          {missing.length > 0 && (
            <div className="notice error">
              <Icon name="alert" />
              <p>Kolom wajib belum dipetakan: {missing.map((m) => m.label).join(', ')}.</p>
            </div>
          )}
          <div className="form-footer">
            <Button kind="secondary" onClick={reset}>
              Kembali
            </Button>
            <Button icon="arrow" disabled={missing.length > 0} onClick={() => setStep(3)}>
              Lanjut ke Validasi
            </Button>
          </div>
        </section>
      )}

      {step === 3 && (
        <>
          <div className="summary-grid">
            <StatCard label="TOTAL BARIS" value={rows.length} icon="file" />
            <StatCard label="DATA VALID" value={result.valid.length} icon="check" />
            <StatCard label="BARIS ERROR" value={errorRows} icon="alert" error />
          </div>
          <section className="content-card">
            <div className="card-heading">
              <div>
                <span className="overline">HASIL PEMERIKSAAN</span>
                <h2>Baris Bermasalah</h2>
              </div>
              <Button
                kind="secondary"
                icon="download"
                disabled={!result.issues.length}
                onClick={errorReport}
              >
                Unduh Laporan Error
              </Button>
            </div>
            {result.issues.length === 0 ? (
              <div className="notice ok">
                <Icon name="check" />
                <p>Semua baris valid dan siap diimpor.</p>
              </div>
            ) : (
              <>
                <div className="notice error">
                  <Icon name="alert" />
                  <p>
                    Baris dengan error tidak akan diimpor. Perbaiki berkas dan unggah ulang jika
                    seluruh data perlu dimasukkan.
                  </p>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>BARIS</th>
                        <th>KOLOM</th>
                        <th>NILAI PADA BERKAS</th>
                        <th>PESAN ERROR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.issues.slice(0, 100).map((i, k) => (
                        <tr key={k}>
                          <td>
                            <span className="row-number">{i.row}</span>
                          </td>
                          <td>
                            <strong>{i.col}</strong>
                          </td>
                          <td>
                            <code>{i.value || '(kosong)'}</code>
                          </td>
                          <td className="error-text">{i.msg}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {result.issues.length > 100 && (
                  <p className="muted-p" style={{ marginTop: 10 }}>
                    Menampilkan 100 dari {result.issues.length} masalah. Unduh laporan untuk daftar
                    lengkap.
                  </p>
                )}
              </>
            )}
            <div className="form-footer">
              <Button kind="secondary" onClick={() => setStep(2)}>
                Kembali ke Pemetaan
              </Button>
              <div>
                <span className="footer-note">Hanya data valid yang akan diproses</span>
                <Button icon="upload" disabled={!result.valid.length} onClick={doImport}>
                  Impor Baris Valid
                </Button>
              </div>
            </div>
          </section>
        </>
      )}

      {step === 4 && (
        <section className="content-card done-card">
          <div className="success-icon">
            <Icon name="check" size={34} strokeWidth={2.2} />
          </div>
          <h2>{imported} pendaftar berhasil diimpor</h2>
          <p className="muted-p">
            Nomor Virtual Account telah diterbitkan untuk setiap pendaftar.
            {errorRows > 0 ? ` ${errorRows} baris dilewati karena error.` : ''}
          </p>
          <div className="wave-actions" style={{ justifyContent: 'center' }}>
            <Button kind="secondary" onClick={reset}>
              Impor Berkas Lain
            </Button>
            <Button icon="arrow" onClick={() => go('registrants')}>
              Lihat Daftar Pendaftar
            </Button>
          </div>
        </section>
      )}
    </AdminShell>
  )
}
