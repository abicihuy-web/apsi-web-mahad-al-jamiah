'use client'
import { useState, type CSSProperties, type ReactNode } from 'react'
import {
  Button,
  Field,
  Icon,
  Logo,
  Modal,
  StatusBadge,
  copyText,
  fileStoreKey,
  useToast,
} from './ui'
import {
  CAMPUSES,
  CATS,
  catOf,
  fileStore,
  filled,
  fmtDateTime,
  fmtRange,
  fmtVA,
  remaining,
  rupiah,
  statusTone,
  useApp,
  validateNew,
  type Campus,
  type Category,
  type Data,
  type NewRegistrant,
  type Wave,
} from './store'

export const displayWave = (d: Data): Wave | undefined =>
  d.waves.find((w) => w.status === 'Aktif') ??
  [...d.waves]
    .filter((w) => w.status === 'Terjadwal')
    .sort((a, b) => a.open.localeCompare(b.open))[0] ??
  d.waves[d.waves.length - 1]

export function Navbar() {
  const { route, go, session, openLogin } = useApp()
  const items: [string, () => void, boolean][] = [
    ['Beranda', () => go('home'), route.name === 'home'],
    [
      'Info Pendaftaran',
      () => {
        go('home')
        setTimeout(
          () => document.getElementById('info')?.scrollIntoView({ behavior: 'smooth' }),
          60,
        )
      },
      false,
    ],
    ['Sisa Kuota', () => go('quota'), route.name === 'quota'],
    ['Pembayaran', () => go('status'), route.name === 'status'],
  ]
  return (
    <nav className="public-nav">
      <Logo onClick={() => go('home')} />
      <div className="public-links">
        {items.map(([n, fn, active]) => (
          <button key={n} className={active ? 'active' : ''} onClick={fn}>
            {n}
          </button>
        ))}
      </div>
      <Button onClick={() => (session ? go('dashboard') : openLogin())}>
        {session ? 'Dashboard' : 'Masuk'}
      </Button>
    </nav>
  )
}

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="public-page">
      <Navbar />
      {children}
      <footer>
        <strong>Ma&apos;had Al-Jami&apos;ah UIN Sunan Ampel Surabaya</strong>
        <span>Jl. Ahmad Yani No. 117, Surabaya &copy; {new Date().getFullYear()}</span>
        <span>Sistem Informasi Pendaftaran dan Penilaian Mahasantri</span>
      </footer>
      <RequirementsModal />
    </div>
  )
}

function RequirementsModal() {
  const { reqOpen, setReqOpen, go, data } = useApp()
  if (!reqOpen) return null
  const open = displayWave(data)?.status === 'Aktif'
  return (
    <Modal
      title="Persyaratan Pendaftaran"
      onClose={() => setReqOpen(false)}
      footer={
        <>
          <Button kind="secondary" onClick={() => setReqOpen(false)}>
            Tutup
          </Button>
          <Button
            disabled={!open}
            icon="arrow"
            onClick={() => {
              setReqOpen(false)
              go('register')
            }}
          >
            Daftar Sekarang
          </Button>
        </>
      }
    >
      <ol className="req-list">
        <li>Data diri lengkap sesuai identitas: nama lengkap, NIK 16 digit, dan jenis kelamin.</li>
        <li>Nomor kontak aktif yang dapat dihubungi.</li>
        <li>Memilih kategori pendaftaran (Putra/Putri, Baru/Lama) yang kuotanya masih tersedia.</li>
        <li>Jalur Kerja Sama MUI Jatim: asal rekomendasi dan unggah surat rekomendasi.</li>
        <li>
          Pembayaran biaya tinggal {rupiah(data.settings.fee)}/tahun melalui Virtual Account sebelum
          batas waktu bayar.
        </li>
      </ol>
      {!open && (
        <div className="notice info">
          <Icon name="alert" />
          <p>Pendaftaran saat ini belum dibuka.</p>
        </div>
      )}
    </Modal>
  )
}

// ---------- Beranda ----------
export function DonutMini({
  cat,
  w,
  data,
  big,
}: {
  cat: Category
  w: Wave
  data: Data
  big?: boolean
}) {
  const used = filled(data, w, cat)
  const left = remaining(data, w, cat)
  const pct = w.quota[cat] ? Math.min(100, Math.round((used / w.quota[cat]) * 100)) : 100
  const locked = left <= 0
  const color = cat.startsWith('Putra') ? '#3B3A78' : '#C2507A'
  return (
    <div className={`home-donut-card ${locked ? 'locked' : ''}`}>
      <h3>Mahasantri {cat}</h3>
      <p>{locked ? 'Kuota penuh' : `Sisa ${left} dari ${w.quota[cat]}`}</p>
      <div
        className={`donut ${big ? 'big' : ''}`}
        style={
          { '--pct': `${pct * 3.6}deg`, '--donut': locked ? '#A9B5AF' : color } as CSSProperties
        }
      >
        <div>
          {locked ? (
            <Icon name="lock" size={28} />
          ) : (
            <strong>
              {pct}
              <small>%</small>
            </strong>
          )}
        </div>
      </div>
    </div>
  )
}

export function HomeScreen() {
  const { data, go, setReqOpen } = useApp()
  const w = displayWave(data)
  const open = w?.status === 'Aktif'
  const waves = [...data.waves].sort((a, b) => a.open.localeCompare(b.open)).slice(0, 2)
  const steps = [
    ['Isi Formulir Pendaftaran', '01', 'Pilih kategori dan lengkapi data pendaftaran online.'],
    ['Terima Nomor VA', '02', 'Tagihan dan nomor Virtual Account tampil otomatis.'],
    ['Bayar dan Verifikasi', '03', 'Pengurus memverifikasi pembayaran dari data VA bank.'],
    ['Check-In', '04', 'Tunjukkan status lunas sebagai bukti digital.'],
  ]
  return (
    <PublicShell>
      <header className="home-hero">
        <h1>
          Pendaftaran Mahasantri
          <br />
          Ma'had Al-Jami'ah UINSA
        </h1>
        <div className="home-cta">
          <button
            className="btn primary home-btn"
            disabled={!open}
            onClick={() => go("register")}
          >
            Daftar Sekarang
          </button>
          <button
            className="btn secondary home-btn"
            onClick={() => window.open("/persyaratan.pdf", "_blank")}
          >
            Lihat Persyaratan
          </button>
        </div>
        {!open && (
          <p className="hero-note">
            Pendaftaran belum dibuka. Lihat jadwal pada bagian Informasi
            Pendaftaran.
          </p>
        )}
      </header>
      <main className="home-main">
        <section className="home-quota">
          <h2 className="serif-small">Sisa Kuota Real Time</h2>
          <div className="home-donuts">
            {w &&
              CATS.map((c) => (
                <DonutMini key={c} cat={c} w={w} data={data} big />
              ))}
          </div>
        </section>
        <section className="home-info" id="info">
          <h2 className="serif-small dark">Informasi Pendaftaran</h2>
          <div className="home-info-grid">
            <div className="home-info-cards">
              {waves.map((x) => (
                <div key={x.id} className="glass-card">
                  <div className="glass-card-header">
                    <span className="glass-badge">{x.name}</span>
                    {x.status === "Aktif" && (
                      <span className="glass-card-status">● Sedang Dibuka</span>
                    )}
                  </div>
                  <h3>Periode Pendaftaran</h3>
                  <hr />
                  <strong>{fmtRange(x.open, x.close)}</strong>
                  <p>
                    Ditutup otomatis saat kuota kategori terpenuhi atau periode
                    berakhir, tanpa seleksi tambahan.
                  </p>
                </div>
              ))}
              <div className="glass-card">
                <div className="glass-card-header">
                  <span className="glass-badge">Biaya Kuliah &amp; Asrama</span>
                </div>
                <h3>Biaya Tinggal</h3>
                <hr />
                <strong>
                  {rupiah(data.settings.fee)} <small>/tahun</small>
                </strong>
                <p>
                  Bayar sekaligus, atau dicicil 2×: Rp5.000.000 dan Rp3.000.000
                  melalui Virtual Account.
                </p>
              </div>
              <button
                className="btn primary home-wide"
                onClick={() => window.open("/persyaratan.pdf", "_blank")}
              >
                Lihat Persyaratan <Icon name="arrow" size={16} />
              </button>
              <button
                className="btn primary home-wide"
                style={{ width: "auto", gap: "1.5rem" }}
                onClick={() =>
                  window.open("/Panduan_Pembayaran_VA_BTN.pdf", "_blank")
                }
              >
                Panduan pembayaran VA <Icon name="arrow" size={16} />
              </button>
            </div>
            <img
              className="home-photo"
              src="/gedung.png"
              alt="Gedung Ma'had Al-Jami'ah UINSA"
            />
          </div>
        </section>
        <section className="home-flow">
          <h2>Alur Pendaftaran</h2>
          <p>Mahasantri Ma'had Al-Jami'iyah</p>
          <div className="flow-strip">
            {steps.map(([t, n, d]) => (
              <div key={n}>
                <div className="flow-top">
                  <h3>{t}</h3>
                  <span>{n}</span>
                </div>
                <small>{d}</small>
              </div>
            ))}
          </div>
        </section>
      </main>
    </PublicShell>
  );
}

// ---------- Formulir Pendaftaran (4 Bagian / Multi-Step) ----------
export function RegisterScreen() {
  const { data, go, addRegistrants, setReqOpen } = useApp()
  const toast = useToast()

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)

  const [f, setF] = useState({
    // Bagian 1: Data Diri Mhs + NIM
    name: '',
    nik: '',
    nim: '',
    gender: '',
    email: '',
    contact: '',

    // Bagian 2: Data Orang Tua
    parentName: '',
    parentJob: '',
    parentPhone: '',
    parentAddress: '',

    // Bagian 3: Kemampuan Calon Mahasantri
    quranSkill: 'Lancar dengan Tajwid',
    priorHafalan: 'Juz 30 (Juz \'Amma)',

    // Bagian 4: Kelengkapan Data & Beasiswa
    campus: 'Ahmad Yani' as Campus,
    waveId: '',
    kind: '',
    track: 'Reguler',
    origin: '',
    hasScholarship: false,
    scholarshipName: 'KIP Kuliah',
    agree: false,
  })

  const [payPlan, setPayPlan] = useState<'Lunas' | 'Cicil 2×' | ''>('Lunas')
  const [letter, setLetter] = useState<File | null>(null)
  const [sending, setSending] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Pilih gelombang yang aktif sesuai kampus yang dipilih
  const campusWaves = data.waves.filter((w) => (w.campus || 'Ahmad Yani') === f.campus)
  const activeWave =
    campusWaves.find((w) => w.status === 'Aktif') ||
    data.waves.find((w) => w.status === 'Aktif') ||
    data.waves[0]

  const set = (k: string, v: string | boolean) => {
    setF((p) => ({ ...p, [k]: v }))
    setErrors((e) => ({ ...e, [k]: '' }))
  }

  const validateStep = (s: number): boolean => {
    const e: Record<string, string> = {}
    if (s === 1) {
      if (f.name.trim().length < 3) e.name = 'Nama lengkap wajib diisi (minimal 3 karakter).'
      if (!/^\d{16}$/.test(f.nik)) e.nik = 'NIK harus terdiri dari 16 digit angka.'
      if (f.nim && !/^\d{8,14}$/.test(f.nim.replace(/\D/g, '')))
        e.nim = 'NIM terdiri dari 8–14 digit angka.'
      if (!f.gender) e.gender = 'Pilih jenis kelamin.'
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim()))
        e.email = 'Email wajib diisi dengan format yang valid.'
      if (!/^(\+62|62|0)8\d{7,12}$/.test(f.contact.replace(/[\s-]/g, '')))
        e.contact = 'Format nomor kontak tidak valid (contoh: 08123456789).'
    } else if (s === 2) {
      if (f.parentName.trim().length < 3)
        e.parentName = 'Nama orang tua/wali wajib diisi.'
      if (!/^(\+62|62|0)8\d{7,12}$/.test(f.parentPhone.replace(/[\s-]/g, '')))
        e.parentPhone = 'Nomor HP orang tua tidak valid.'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const goNext = () => {
    if (validateStep(step)) {
      setStep((p) => Math.min(4, p + 1) as 1 | 2 | 3 | 4)
      window.scrollTo({ top: 120, behavior: 'smooth' })
    } else {
      toast('Periksa kembali kolom yang bertanda merah.', 'error')
    }
  }

  const pickKind = (v: string) => {
    if (v !== 'Lama') return set('kind', v)
    if (!validateStep(1)) {
      setStep(1)
      toast('Lengkapi data diri terlebih dahulu untuk Mahasantri Lama.', 'error')
      return
    }
    go({
      name: 'registerLama',
      state: {
        name: f.name,
        nik: f.nik,
        email: f.email.trim(),
        gender: f.gender,
        contact: f.contact,
      },
    })
  }

  const catLeft = (g: string, k: string) => {
    if (!activeWave) return 0
    return remaining(data, activeWave, `${g} ${k}` as Category)
  }

  const submit = async () => {
    if (!activeWave) return toast('Tidak ada gelombang aktif.', 'error')
    const e: Record<string, string> = {}
    if (!f.gender) e.gender = 'Pilih jenis kelamin.'
    if (!f.kind) e.kind = 'Pilih kategori pendaftaran.'

    const n: NewRegistrant = {
      name: f.name.trim(),
      nik: f.nik,
      nim: f.nim ? f.nim.trim() : undefined,
      gender: (f.gender || 'Putra') as 'Putra',
      kind: (f.kind || 'Baru') as 'Baru',
      email: f.email.trim(),
      contact: f.contact,
      waveId: activeWave.id,
      campus: f.campus,
      track: f.track as 'Reguler',
      origin: f.origin,
      letter: letter?.name,
      parentName: f.parentName.trim(),
      parentJob: f.parentJob.trim(),
      parentPhone: f.parentPhone.trim(),
      quranSkill: f.quranSkill,
      priorHafalan: f.priorHafalan,
      hasScholarship: f.hasScholarship,
      scholarshipName: f.hasScholarship ? f.scholarshipName : undefined,
      source: 'Online',
      payPlan: f.track === 'MUI Jatim' ? undefined : (payPlan ? payPlan : 'Lunas'),
    }

    const v = validateNew(data, n)
    if (!f.gender || !f.kind) delete v.kind
    Object.assign(e, v)
    if (f.track === 'MUI Jatim' && !letter)
      e.letter = 'Unggah surat rekomendasi (PDF/JPG/PNG).'
    if (!f.agree) e.agree = 'Anda harus menyatakan data sudah benar.'

    setErrors(e)
    if (Object.keys(e).length) {
      toast('Lengkapi seluruh persyaratan sebelum mengirim.', 'error')
      return
    }

    setSending(true)
    const res = await addRegistrants([n])
    setSending(false)
    if (!res.ok) {
      setErrors(res.errors[0] ?? {})
      return toast(res.error ?? 'Pendaftaran gagal dikirim.', 'error')
    }
    const r = res.created[0]
    if (letter) fileStore.set(fileStoreKey(r.id, 'letter'), letter)
    go({ name: 'confirmation', id: r.id })
  }

  const cats = f.gender ? (['Baru', 'Lama'] as const) : []

  return (
    <PublicShell>
      <main className="public-main confirmation-main">
        <div className="reg-card" style={{ maxWidth: 760 }}>
          <span className="public-overline" style={{ color: "#667a70" }}>
            PENDAFTARAN MAHASANTRI BARU &amp; LAMA • KAMPUS{" "}
            {f.campus.toUpperCase()}
          </span>
          <h1>Formulir Pendaftaran Ma'had</h1>
          <p className="reg-sub">
            Silakan lengkapi 4 bagian formulir berikut secara berurutan untuk
            menerbitkan nomor Virtual Account (VA).
          </p>

          {/* Stepper Navigation */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: "0.5rem",
              margin: "1.25rem 0 1.75rem",
            }}
          >
            {[
              { s: 1, title: "Data Diri Mhs", sub: "Identitas & NIM" },
              { s: 2, title: "Data Orang Tua", sub: "Kontak & Wali" },
              { s: 3, title: "Kemampuan Santri", sub: "Al-Qur’an & Hafalan" },
              { s: 4, title: "Data & Beasiswa", sub: "Kampus & Biaya" },
            ].map((it) => (
              <button
                key={it.s}
                type="button"
                onClick={() => {
                  if (it.s < step) setStep(it.s as 1 | 2 | 3 | 4);
                }}
                style={{
                  padding: "0.65rem 0.5rem",
                  borderRadius: 8,
                  border:
                    step === it.s ? "2px solid #135438" : "1px solid #d5ded9",
                  background:
                    step === it.s
                      ? "#e8f5ed"
                      : step > it.s
                        ? "#f6faf8"
                        : "#fff",
                  color: step === it.s ? "#135438" : "#687b70",
                  fontWeight: step === it.s ? 700 : 500,
                  fontSize: "0.82rem",
                  cursor: it.s < step ? "pointer" : "default",
                  textAlign: "center",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 2,
                }}
              >
                <span
                  style={{ fontSize: "0.7rem", opacity: 0.8, fontWeight: 700 }}
                >
                  TAHAP {it.s}
                </span>
                <span style={{ fontSize: "0.82rem" }}>{it.title}</span>
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (step < 4) goNext();
              else submit();
            }}
            noValidate
          >
            {/* 1. DATA DIRI MAHASANTRI + INPUTAN NIM */}
            {step === 1 && (
              <div>
                <div style={{ marginBottom: "1rem" }}>
                  <h3
                    style={{ margin: 0, color: "#135438", fontSize: "1.15rem" }}
                  >
                    1. Data Diri Calon Mahasantri
                  </h3>
                  <small style={{ color: "#557264" }}>
                    Pastikan nama dan nomor identitas kependudukan sesuai dengan
                    KTP / Kartu Keluarga
                  </small>
                </div>
                <div className="form-grid">
                  <Field label="NAMA LENGKAP *" error={errors.name}>
                    <input
                      value={f.name}
                      onChange={(e) => set("name", e.target.value)}
                      placeholder="Sesuai identitas resmi"
                    />
                  </Field>
                  <Field
                    label="NIK (16 DIGIT) *"
                    error={errors.nik}
                    hint="Nomor Induk Kependudukan"
                  >
                    <input
                      value={f.nik}
                      inputMode="numeric"
                      maxLength={16}
                      onChange={(e) =>
                        set("nik", e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="Masukkan 16 digit NIK"
                    />
                  </Field>
                  <Field
                    label="NIM (NOMOR INDUK MAHASISWA)"
                    error={errors.nim}
                    hint="Wajib jika sudah memiliki NIM UINSA (opsional bagi camaba baru)"
                  >
                    <input
                      value={f.nim}
                      inputMode="numeric"
                      maxLength={14}
                      onChange={(e) =>
                        set("nim", e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="Contoh: 07040123001"
                    />
                  </Field>
                  <Field label="JENIS KELAMIN *" error={errors.gender}>
                    <select
                      value={f.gender}
                      onChange={(e) => set("gender", e.target.value)}
                    >
                      <option value="">Pilih jenis kelamin</option>
                      <option value="Putra">Putra (Laki-laki)</option>
                      <option value="Putri">Putri (Perempuan)</option>
                    </select>
                  </Field>
                  <Field
                    label="EMAIL AKTIF *"
                    error={errors.email}
                    hint="Akun login mahasantri dikirim ke email ini"
                  >
                    <input
                      type="email"
                      value={f.email}
                      autoComplete="email"
                      onChange={(e) => set("email", e.target.value)}
                      placeholder="nama@email.com"
                    />
                  </Field>
                  <Field
                    label="NOMOR WHATSAPP / HP *"
                    error={errors.contact}
                    hint="Digunakan untuk notifikasi pendaftaran & verifikasi"
                  >
                    <input
                      value={f.contact}
                      inputMode="tel"
                      onChange={(e) => set("contact", e.target.value)}
                      placeholder="Contoh: 08123456789"
                    />
                  </Field>
                </div>
                <div className="reg-actions" style={{ marginTop: "1.5rem" }}>
                  <Button kind="secondary" onClick={() => go("home")}>
                    Batal
                  </Button>
                  <Button type="button" icon="arrow" onClick={goNext}>
                    Lanjut ke Data Orang Tua
                  </Button>
                </div>
              </div>
            )}

            {/* 2. ISI DATA ORANG TUA */}
            {step === 2 && (
              <div>
                <div style={{ marginBottom: "1rem" }}>
                  <h3
                    style={{ margin: 0, color: "#135438", fontSize: "1.15rem" }}
                  >
                    2. Data Orang Tua / Wali Mahasantri
                  </h3>
                  <small style={{ color: "#557264" }}>
                    Informasi kontak wali untuk keperluan darurat dan pembinaan
                    asrama
                  </small>
                </div>
                <div className="form-grid">
                  <Field
                    label="NAMA ORANG TUA / WALI *"
                    error={errors.parentName}
                  >
                    <input
                      value={f.parentName}
                      onChange={(e) => set("parentName", e.target.value)}
                      placeholder="Nama lengkap ayah / ibu / wali"
                    />
                  </Field>
                  <Field label="PEKERJAAN ORANG TUA" error={errors.parentJob}>
                    <input
                      value={f.parentJob}
                      onChange={(e) => set("parentJob", e.target.value)}
                      placeholder="Contoh: PNS / Guru / Wiraswasta"
                    />
                  </Field>
                  <Field
                    label="NOMOR HP / WHATSAPP ORANG TUA *"
                    error={errors.parentPhone}
                    hint="Pastikan nomor aktif dapat dihubungi"
                  >
                    <input
                      value={f.parentPhone}
                      inputMode="tel"
                      onChange={(e) => set("parentPhone", e.target.value)}
                      placeholder="Contoh: 081234567890"
                    />
                  </Field>
                  <Field label="ALAMAT ASAL / DOMISILI ORANG TUA">
                    <input
                      value={f.parentAddress}
                      onChange={(e) => set("parentAddress", e.target.value)}
                      placeholder="Kota / Kabupaten tempat tinggal"
                    />
                  </Field>
                </div>
                <div className="reg-actions" style={{ marginTop: "1.5rem" }}>
                  <Button kind="secondary" onClick={() => setStep(1)}>
                    Kembali
                  </Button>
                  <Button type="button" icon="arrow" onClick={goNext}>
                    Lanjut ke Kemampuan Santri
                  </Button>
                </div>
              </div>
            )}

            {/* 3. KEMAMPUAN CALON MAHASANTRI */}
            {step === 3 && (
              <div>
                <div style={{ marginBottom: "1rem" }}>
                  <h3
                    style={{ margin: 0, color: "#135438", fontSize: "1.15rem" }}
                  >
                    3. Kemampuan Calon Mahasantri
                  </h3>
                  <small style={{ color: "#557264" }}>
                    Pemetaan awal kemampuan bacaan dan hafalan untuk penempatan
                    halaqah / bimbingan tahsin
                  </small>
                </div>
                <div className="form-grid">
                  <Field
                    label="KEMAMPUAN MEMBACA AL-QUR'AN *"
                    hint="Pilih kondisi kemampuan tilawah Anda saat ini"
                  >
                    <select
                      value={f.quranSkill}
                      onChange={(e) => set("quranSkill", e.target.value)}
                    >
                      <option value="Lancar dengan Tajwid">
                        Lancar dengan Tajwid (Fasih)
                      </option>
                      <option value="Cukup Lancar">
                        Cukup Lancar (Perlu pemantapan makhraj)
                      </option>
                      <option value="Belum Lancar / Terbata-bata">
                        Belum Lancar (Perlu bimbingan dasar tahsin)
                      </option>
                    </select>
                  </Field>

                  <Field
                    label="RIWAYAT HAFALAN SEBELUMNYA"
                    hint="Berapa juz yang pernah dihafalkan sebelumnya"
                  >
                    <select
                      value={f.priorHafalan}
                      onChange={(e) => set("priorHafalan", e.target.value)}
                    >
                      <option value="Belum Ada">Belum ada hafalan</option>
                      <option value="Juz 30 (Juz 'Amma)">
                        Juz 30 (Juz 'Amma)
                      </option>
                      <option value="1 - 5 Juz">1 – 5 Juz</option>
                      <option value="6 - 10 Juz">6 – 10 Juz</option>
                      <option value="11 - 20 Juz">11 – 20 Juz</option>
                      <option value="30 Juz (Hafidz/Hafidzah)">
                        30 Juz Lengkap (Hafidz/Hafidzah)
                      </option>
                    </select>
                  </Field>
                </div>
                <div className="reg-actions" style={{ marginTop: "1.5rem" }}>
                  <Button kind="secondary" onClick={() => setStep(2)}>
                    Kembali
                  </Button>
                  <Button type="button" icon="arrow" onClick={goNext}>
                    Lanjut ke Data &amp; Beasiswa
                  </Button>
                </div>
              </div>
            )}

            {/* 4. KELENGKAPAN DATA & BEASISWA */}
            {step === 4 && (
              <div>
                <div style={{ marginBottom: "1rem" }}>
                  <h3
                    style={{ margin: 0, color: "#135438", fontSize: "1.15rem" }}
                  >
                    4. Kelengkapan Pendaftaran &amp; Beasiswa
                  </h3>
                  <small style={{ color: "#557264" }}>
                    Pilihan penempatan kampus, skema pembayaran, dan jalur
                    beasiswa
                  </small>
                </div>

                <div className="form-grid">
                  {/* Pilihan Kampus */}
                  <Field label="LOKASI KAMPUS TUJUAN *">
                    <select
                      value={f.campus}
                      onChange={(e) => set("campus", e.target.value as Campus)}
                    >
                      {CAMPUSES.map((c) => (
                        <option key={c} value={c}>
                          Kampus {c}
                        </option>
                      ))}
                    </select>
                  </Field>

                  {/* Kategori */}
                  <Field
                    label="KATEGORI PENDAFTARAN *"
                    error={errors.kind}
                    hint={
                      f.gender
                        ? undefined
                        : "Pilih jenis kelamin terlebih dahulu"
                    }
                  >
                    <select
                      value={f.kind}
                      disabled={!f.gender}
                      onChange={(e) => pickKind(e.target.value)}
                    >
                      <option value="">Pilih kategori</option>
                      {cats.map((k) => {
                        const l = catLeft(f.gender, k);
                        return (
                          <option key={k} value={k} disabled={l <= 0}>
                            Mahasantri {k}{" "}
                            {l <= 0
                              ? "(Terkunci – kuota penuh)"
                              : `(sisa ${l})`}
                          </option>
                        );
                      })}
                    </select>
                  </Field>

                  {/* Jalur Pendaftaran */}
                  <Field label="JALUR PENDAFTARAN *" error={errors.track}>
                    <select
                      value={f.track}
                      onChange={(e) => {
                        const val = e.target.value;
                        set("track", val);
                        if (val === "MUI Jatim") {
                          setPayPlan("");
                          set("hasScholarship", true);
                          set("scholarshipName", "Beasiswa MUI Jatim");
                        } else {
                          if (!payPlan) setPayPlan("Lunas");
                        }
                      }}
                    >
                      <option value="Reguler">Reguler</option>
                      <option value="MUI Jatim">
                        Kerja Sama MUI Jatim (Kuota Khusus)
                      </option>
                    </select>
                  </Field>

                  {/* Skema Pembayaran */}
                  <Field
                    label="SKEMA PEMBAYARAN BIAYA TINGGAL *"
                    hint={
                      f.track === "MUI Jatim"
                        ? "Terkunci: Pendaftar jalur kerja sama MUI Jatim bebas biaya tinggal (Gratis / Beasiswa Penuh)."
                        : "Pilihan pembayaran sekaligus atau cicilan dua kali (SRS 2.1)"
                    }
                  >
                    <select
                      value={f.track === "MUI Jatim" ? "" : payPlan}
                      disabled={f.track === "MUI Jatim"}
                      style={
                        f.track === "MUI Jatim"
                          ? {
                              backgroundColor: "#f1f5f9",
                              cursor: "not-allowed",
                              color: "#64748b",
                            }
                          : undefined
                      }
                      onChange={(e) =>
                        setPayPlan(e.target.value as "Lunas" | "Cicil 2×")
                      }
                    >
                      {f.track === "MUI Jatim" ? (
                        <option value="">
                          -- Bebas Biaya (Gratis Jalur Kerja Sama MUI) --
                        </option>
                      ) : (
                        <>
                          <option value="Lunas">
                            Bayar Sekaligus – Rp 8.000.000 / tahun
                          </option>
                          <option value="Cicil 2×">
                            Cicil 2× – Rp 5.000.000 & Rp 3.000.000
                          </option>
                        </>
                      )}
                    </select>
                  </Field>

                  {/* Program Beasiswa */}
                  <Field label="APAKAH PENERIMA BEASISWA?">
                    <select
                      value={f.hasScholarship ? "ya" : "tidak"}
                      onChange={(e) =>
                        set("hasScholarship", e.target.value === "ya")
                      }
                    >
                      <option value="tidak">Tidak (Reguler Mandiri)</option>
                      <option value="ya">Ya, Penerima Beasiswa</option>
                    </select>
                  </Field>

                  {f.hasScholarship && (
                    <Field label="NAMA / JENIS BEASISWA">
                      <select
                        value={f.scholarshipName}
                        onChange={(e) => set("scholarshipName", e.target.value)}
                      >
                        <option value="KIP Kuliah">KIP Kuliah</option>
                        <option value="Beasiswa Tahfidz Al-Qur'an">
                          Beasiswa Tahfidz Al-Qur'an
                        </option>
                        <option value="Beasiswa MUI Jatim">
                          Beasiswa MUI Jatim
                        </option>
                        <option value="Beasiswa Prestasi / Pemda">
                          Beasiswa Prestasi / Pemda
                        </option>
                      </select>
                    </Field>
                  )}

                  {/* Khusus Jalur MUI */}
                  {f.track === "MUI Jatim" && (
                    <>
                      <Field
                        label="ASAL REKOMENDASI MUI *"
                        error={errors.origin}
                      >
                        <input
                          value={f.origin}
                          onChange={(e) => set("origin", e.target.value)}
                          placeholder="Contoh: MUI Kab. Sidoarjo / MUI Prov. Jatim"
                        />
                      </Field>
                      <Field
                        label="SURAT REKOMENDASI RESMI *"
                        error={errors.letter}
                      >
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) => {
                            setLetter(e.target.files?.[0] ?? null);
                            setErrors((x) => ({ ...x, letter: "" }));
                          }}
                        />
                      </Field>
                    </>
                  )}
                </div>

                <div style={{ marginTop: "1.25rem" }}>
                  <label className={`check ${errors.agree ? "has-error" : ""}`}>
                    <input
                      type="checkbox"
                      checked={f.agree}
                      onChange={(e) => set("agree", e.target.checked)}
                    />
                    <span>
                      Saya menyatakan bahwa data yang saya isikan adalah benar,
                      dan saya menyetujui{" "}
                      <button
                        type="button"
                        className="link"
                        onClick={() =>
                          window.open("/persyaratan.pdf", "_blank")
                        }
                      >
                        persyaratan pendaftaran Ma'had Al-Jami'ah
                      </button>
                      .
                    </span>
                  </label>
                  {errors.agree && (
                    <small className="field-error check-err">
                      {errors.agree}
                    </small>
                  )}
                </div>

                <div className="reg-actions" style={{ marginTop: "1.5rem" }}>
                  <Button kind="secondary" onClick={() => setStep(3)}>
                    Kembali
                  </Button>
                  <Button type="submit" icon="arrow" disabled={sending}>
                    {sending
                      ? "Mengirim Data..."
                      : "Kirim Pendaftaran & Terbitkan VA"}
                  </Button>
                </div>
              </div>
            )}
          </form>
        </div>
      </main>
    </PublicShell>
  );
}

// ---------- Konfirmasi ----------
export function PublicSteps({ activeNext = 3 }: { activeNext?: number }) {
  const steps = [
    ['01', 'Isi Formulir'],
    ['02', 'Terima Nomor VA'],
    ['03', 'Bayar & Verifikasi'],
    ['04', 'Check-In'],
  ]
  return (
    <div className="public-steps">
      {steps.map(([n, l], i) => (
        <div
          className={`${i + 1 < activeNext ? 'complete' : ''} ${i + 1 === activeNext ? 'next' : ''}`}
          key={n}
        >
          <span>{i + 1 < activeNext ? <Icon name="check" size={17} /> : n}</span>
          <div>
            <small>
              {i + 1 < activeNext ? 'SELESAI' : i + 1 === activeNext ? 'BERIKUTNYA' : 'SELANJUTNYA'}
            </small>
            <strong>{l}</strong>
          </div>
        </div>
      ))}
    </div>
  )
}

export function ConfirmationScreen() {
  const { data, route, go } = useApp()
  const toast = useToast()
  const r = data.registrants.find((x) => x.id === route.id)
  if (!r)
    return (
      <PublicShell>
        <main className="public-main confirmation-main">
          <div className="confirm-card">
            <h1>Data tidak ditemukan</h1>
            <p>Silakan lakukan pendaftaran terlebih dahulu.</p>
            <div style={{ height: 16 }} />
            <Button onClick={() => go('home')}>Kembali ke Beranda</Button>
          </div>
        </main>
      </PublicShell>
    )
  return (
    <PublicShell>
      <main className="public-main confirmation-main">
        <div className="confirm-card">
          <div className="success-icon">
            <Icon name="check" size={36} strokeWidth={2.2} />
          </div>
          <span className="public-overline">PENDAFTARAN BERHASIL DIKIRIM</span>
          <h1>Pendaftaran Terkirim</h1>
          <p>
            Data pendaftaran Anda telah kami terima. Selesaikan pembayaran sebelum batas waktu yang
            ditentukan.
          </p>
          <div className="reg-number">
            <small>NOMOR PENDAFTARAN</small>
            <strong>{r.regNo}</strong>
          </div>
          <div className="va-public">
            <div>
              <small>NOMOR VIRTUAL ACCOUNT</small>
              <strong>{fmtVA(r.va)}</strong>
            </div>
            <button
              onClick={async () =>
                toast((await copyText(r.va)) ? 'Nomor VA disalin.' : 'Gagal menyalin.', 'success')
              }
            >
              <Icon name="copy" size={17} />
              Salin VA
            </button>
          </div>
          <div className="deadline" style={{ marginBottom: 12 }}>
            <Icon name="card" />
            <div>
              <small>SKEMA & NOMINAL PEMBAYARAN</small>
              <strong>
                {r.track === 'MUI Jatim'
                  ? 'Gratis (Beasiswa Penuh Jalur Kerja Sama MUI Jatim)'
                  : r.payPlan === 'Cicil 2×'
                  ? 'Cicil 2× (Tahap 1: Rp 5.000.000)'
                  : 'Bayar Sekaligus (Lunas: Rp 8.000.000)'}
              </strong>
            </div>
          </div>
          <div className="deadline">
            <Icon name="clock" />
            <div>
              <small>BATAS WAKTU PEMBAYARAN</small>
              <strong>{fmtDateTime(r.deadline)}</strong>
            </div>
          </div>
          <Button icon="arrow" onClick={() => go({ name: 'status', id: r.id })}>
            Lihat Status Pendaftaran
          </Button>
        </div>
        <section className="journey">
          <div>
            <span>ALUR PENDAFTARAN</span>
            <h2>Langkah Anda Selanjutnya</h2>
          </div>
          <PublicSteps activeNext={3} />
        </section>
      </main>
    </PublicShell>
  )
}

// ---------- Status / Pembayaran ----------
const maskEmail = (e: string) => {
  const [u, d] = e.split('@')
  return u && d ? `${u.slice(0, 2)}${'*'.repeat(Math.max(2, u.length - 2))}@${d}` : e
}
export function StatusScreen() {
  const { data, route, lookupRegistrant, submitProof } = useApp()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [nik, setNik] = useState('')
  const [id, setId] = useState(route.id ?? '')
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [forgotOpen, setForgotOpen] = useState(false)
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotNik, setForgotNik] = useState('')
  const [foundList, setFoundList] = useState<Data['registrants']>([])
  const [forgotDone, setForgotDone] = useState(false)

  const r = data.registrants.find((x) => x.id === id)

  const quickPick = (regNo: string, nikVal: string) => {
    setQ(regNo)
    setNik(nikVal)
    setErr({})
  }

  const find = async () => {
    const e: Record<string, string> = {}
    if (!q.trim()) e.q = 'Masukkan nomor pendaftaran / NIK / No. VA.'
    setErr(e)
    if (Object.keys(e).length) return
    setBusy(true)

    const cleanQ = q.trim()
    const cleanNik = nik.trim()

    // Coba cari di memori client
    const localMatch = data.registrants.find(
      (m) =>
        m.regNo.toLowerCase() === cleanQ.toLowerCase() ||
        m.nik === cleanQ ||
        m.nik === cleanNik ||
        m.va === cleanQ ||
        m.va.replace(/\s+/g, '') === cleanQ.replace(/\s+/g, '')
    )

    if (localMatch) {
      setBusy(false)
      setId(localMatch.id)
      return
    }

    const res = await lookupRegistrant(cleanQ, cleanNik || cleanQ)
    setBusy(false)
    if (!res.ok || !res.registrant) return setErr({ q: res.error ?? 'Data pendaftaran tidak ditemukan. Periksa kembali nomor yang Anda masukkan atau gunakan fitur "Lupa Nomor Pendaftaran".' })
    setId(res.registrant.id)
  }

  // Handle Lupa Nomor Pendaftaran (Cari via Email atau NIK)
  const handleRecover = (e: React.FormEvent) => {
    e.preventDefault()
    const em = forgotEmail.trim().toLowerCase()
    const nk = forgotNik.trim()
    if (!em && !nk) {
      toast('Masukkan email atau NIK yang terdaftar.', 'error')
      return
    }

    const matches = data.registrants.filter((reg) => {
      if (em && reg.email.toLowerCase() === em) return true
      if (nk && reg.nik === nk) return true
      return false
    })

    setFoundList(matches)
    setForgotDone(true)
  }

  const step = !r
    ? 1
    : r.status === 'Terverifikasi'
      ? 4
      : r.status === 'Menunggu Verifikasi'
        ? 3
        : 2

  return (
    <PublicShell>
      <main className="public-main confirmation-main">
        <div className="public-title">
          <span>PEMBAYARAN DAN STATUS</span>
          <h1>
            Cek Pembayaran &amp; <em>Status</em>
          </h1>
          <p>Cek tagihan, status verifikasi Virtual Account (VA), cicilan, atau unggah bukti transfer / MoU.</p>
        </div>

        {!r ? (
          <div className="confirm-card" style={{ textAlign: 'left', maxWidth: 620, margin: '0 auto' }}>
            {/* Quick Chips untuk Demo */}
            <div style={{ marginBottom: '1.25rem' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--subtle, #5c6861)', display: 'block', marginBottom: '0.4rem', letterSpacing: '0.04em' }}>
                CONTOH DATA DEMO (KLIK UNTUK ISI CEPAT):
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                <button
                  type="button"
                  onClick={() => quickPick('REG-2026-0001', '3500000000000001')}
                  style={{
                    fontSize: '0.75rem',
                    padding: '0.35rem 0.65rem',
                    borderRadius: '20px',
                    border: '1px solid #c2e2d0',
                    background: '#f2fbf6',
                    color: '#135438',
                    cursor: 'pointer',
                    fontWeight: 500,
                  }}
                >
                  🟢 Ahmad Raihan (Lunas)
                </button>
                <button
                  type="button"
                  onClick={() => quickPick('REG-2026-0002', '3500000000000002')}
                  style={{
                    fontSize: '0.75rem',
                    padding: '0.35rem 0.65rem',
                    borderRadius: '20px',
                    border: '1px solid #fed7aa',
                    background: '#fffaf3',
                    color: '#c2410c',
                    cursor: 'pointer',
                    fontWeight: 500,
                  }}
                >
                  🟠 Fatimatuz (Cicilan)
                </button>
                <button
                  type="button"
                  onClick={() => quickPick('REG-2026-0003', '3500000000000003')}
                  style={{
                    fontSize: '0.75rem',
                    padding: '0.35rem 0.65rem',
                    borderRadius: '20px',
                    border: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    color: '#475569',
                    cursor: 'pointer',
                    fontWeight: 500,
                  }}
                >
                  ⚪ M. Ilham (Belum Bayar)
                </button>
                <button
                  type="button"
                  onClick={() => quickPick('REG-2026-0004', '3500000000000004')}
                  style={{
                    fontSize: '0.75rem',
                    padding: '0.35rem 0.65rem',
                    borderRadius: '20px',
                    border: '1px solid #bfdbfe',
                    background: '#eff6ff',
                    color: '#1d4ed8',
                    cursor: 'pointer',
                    fontWeight: 500,
                  }}
                >
                  🔵 Nurul (MUI Jatim)
                </button>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                find()
              }}
            >
              <Field label="NOMOR PENDAFTARAN / NOMOR VA / NIK" error={err.q}>
                <input
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value)
                    setErr({})
                  }}
                  placeholder="Contoh: REG-2026-0001 atau 9920000100000001"
                />
              </Field>
              <Field
                label="NIK (OPSIONAL BILA SUDAH MENGISI NO. PENDAFTARAN)"
                error={err.nik}
                hint="Gunakan NIK 16 digit jika mencari hanya berdasarkan identitas diri"
              >
                <input
                  value={nik}
                  inputMode="numeric"
                  maxLength={16}
                  onChange={(e) => {
                    setNik(e.target.value.replace(/\D/g, ''))
                    setErr({})
                  }}
                  placeholder="16 digit NIK"
                />
              </Field>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-0.3rem', marginBottom: '1rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    setForgotOpen(true)
                    setForgotDone(false)
                    setFoundList([])
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#135438',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textDecoration: 'underline',
                    padding: 0
                  }}
                >
                  Lupa Nomor Pendaftaran / VA?
                </button>
              </div>

              <Button type="submit" className="full" icon="search" disabled={busy}>
                {busy ? 'Mencari Data…' : 'Cek Status & Pembayaran'}
              </Button>
            </form>
          </div>
        ) : (
          <div className="confirm-card status-card" style={{ maxWidth: 660, margin: '0 auto', textAlign: 'left' }}>
            <div className="status-head">
              <div>
                <small>NOMOR PENDAFTARAN</small>
                <strong style={{ fontSize: '1.25rem', color: '#135438' }}>{r.regNo}</strong>
              </div>
              <StatusBadge tone={statusTone(r.status)}>{r.status}</StatusBadge>
            </div>

            <div className="status-grid">
              <div>
                <small>NAMA MAHASANTRI</small>
                <strong>{r.name}</strong>
              </div>
              <div>
                <small>KATEGORI &amp; JALUR</small>
                <strong>Mahasantri {catOf(r)} ({r.track})</strong>
              </div>
              <div>
                <small>SKEMA PEMBAYARAN</small>
                <span className="badge" style={{ background: '#e8f3ee', color: '#135438', padding: '2px 8px', borderRadius: 4, fontWeight: 600, fontSize: '0.8rem' }}>
                  {r.track === 'MUI Jatim' ? 'Gratis (Beasiswa MUI)' : r.payPlan === 'Cicil 2×' ? 'Cicilan 2 Kali' : 'Lunas Penuh'}
                </span>
              </div>
              <div>
                <small>BATAS WAKTU PEMBAYARAN</small>
                <strong style={{ color: '#b91c1c' }}>{fmtDateTime(r.deadline)}</strong>
              </div>
            </div>

            {/* Kotak Virtual Account Bank BSI / UINSA */}
            <div className="va-public" style={{ background: '#f5faf7', border: '1px solid #c2e2d0', borderRadius: 8, padding: '1rem', marginTop: '1rem' }}>
              <div>
                <small style={{ color: '#446e5b', fontWeight: 600 }}>BANK SYARIAH INDONESIA (BSI) / VIRTUAL ACCOUNT UINSA</small>
                <strong style={{ fontSize: '1.35rem', letterSpacing: '0.05em', color: '#0d3825' }}>{fmtVA(r.va)}</strong>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.78rem', color: '#557264' }}>Atas Nama: <strong>MAHAD UINSA - {r.name.toUpperCase()}</strong></p>
              </div>
              <button
                type="button"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.5rem 0.9rem',
                  borderRadius: 6,
                  border: '1px solid #135438',
                  background: '#135438',
                  color: '#fff',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.85rem'
                }}
                onClick={async () =>
                  toast((await copyText(r.va)) ? 'Nomor VA berhasil disalin!' : 'Gagal menyalin.')
                }
              >
                <Icon name="copy" size={16} />
                Salin VA
              </button>
            </div>

            {/* Rincian Tagihan & Cicilan */}
            <div style={{ marginTop: '1rem', padding: '0.9rem', background: '#fafbfa', borderRadius: 8, border: '1px solid #e5ebe7' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#3f5247' }}>RINCIAN BIAYA TINGGAL</span>
                <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#135438' }}>
                  {r.track === 'MUI Jatim' ? 'Rp 0 (Beasiswa Penuh)' : rupiah(data.settings.fee)}
                </span>
              </div>
              {r.track === 'MUI Jatim' ? (
                <div style={{ fontSize: '0.82rem', color: '#135438', background: '#eaf4ee', padding: '0.5rem 0.75rem', borderRadius: 6 }}>
                  ✓ Bebas biaya pendaftaran dan biaya tinggal tahunan melalui program Beasiswa Kerja Sama MUI Jatim.
                </div>
              ) : r.payPlan === 'Cicil 2×' ? (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', padding: '0.25rem 0', color: '#4a5b51' }}>
                    <span>• Cicilan 1 (Saat Registrasi):</span>
                    <strong>Rp 5.000.000 {r.status === 'Terverifikasi' ? ' (Terbayar)' : ' (Menunggu Pembayaran)'}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', padding: '0.25rem 0', color: '#4a5b51' }}>
                    <span>• Cicilan 2 (Semester Genap):</span>
                    <strong>Rp 3.000.000 (Jatuh tempo Jan 2027)</strong>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', padding: '0.25rem 0', color: '#4a5b51' }}>
                  <span>• Pembayaran 1 Tahun Penuh:</span>
                  <strong>{rupiah(data.settings.fee)} {r.status === 'Terverifikasi' ? ' (Lunas)' : ' (Menunggu Pembayaran)'}</strong>
                </div>
              )}
            </div>

            {/* Status dan Upload Bukti */}
            <div style={{ marginTop: '1rem' }}>
              {r.status === 'Menunggu Pembayaran' && (
                <label className="dropzone small" style={{ cursor: 'pointer', display: 'block', textAlign: 'center', padding: '1.25rem', border: '2px dashed #9bc5b0', borderRadius: 8, background: '#fcfdfc' }}>
                  <Icon name="upload" size={24} />
                  <strong style={{ display: 'block', marginTop: '0.25rem', color: '#135438' }}>Unggah Bukti Transfer / Struk VA / MoU</strong>
                  <small style={{ color: '#687b70' }}>Format JPG, PNG, atau PDF (Maks. 5 MB)</small>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    hidden
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      const res = await submitProof(r.regNo, r.nik, file.name)
                      if (!res.ok) return toast(res.error ?? 'Gagal mengirim berkas.', 'error')
                      fileStore.set(fileStoreKey(r.id, 'proof'), file)
                      toast('Bukti pembayaran / MoU terkirim! Pengurus akan memverifikasi dalam 1x24 jam.')
                    }}
                  />
                </label>
              )}
              {r.status === 'Menunggu Verifikasi' && (
                <div className="notice info">
                  <Icon name="clock" />
                  <p>Bukti ({r.proof ?? 'Tersimpan'}) telah kami terima. Pengurus Ma&apos;had sedang memverifikasi transaksi Anda.</p>
                </div>
              )}
              {r.status === 'Terverifikasi' && (
                <div className="notice ok">
                  <Icon name="check" />
                  <p>
                    <strong>Pembayaran Terverifikasi!</strong> Akun Mahasantri telah dibuat.
                    {r.emailStatus === 'Terkirim'
                      ? ` Kredensial login dikirim ke ${maskEmail(r.email)}.`
                      : ' Silakan gunakan NIK dan password pendaftaran untuk login.'}{' '}
                    Simpan bukti ini untuk ditunjukkan saat Check-In di Ma&apos;had.
                  </p>
                </div>
              )}
              {r.status === 'Ditolak' && (
                <div className="notice error" style={{ margin: 0 }}>
                  <Icon name="alert" />
                  <p>Pembayaran/Pendaftaran ditolak.{r.note ? ` Catatan: ${r.note}` : ''}</p>
                </div>
              )}
            </div>

            <div className="reg-actions" style={{ marginTop: 20, display: 'flex', gap: '0.75rem' }}>
              <Button
                kind="secondary"
                onClick={() => {
                  setId('')
                  setQ('')
                  setNik('')
                }}
              >
                Cari Nomor Lain
              </Button>
            </div>
          </div>
        )}

        {r && (
          <section className="journey">
            <div>
              <span>ALUR PENDAFTARAN</span>
              <h2>Progres Anda Saat Ini</h2>
            </div>
            <PublicSteps activeNext={step} />
          </section>
        )}

        {/* Modal Pemulihan / Lupa Nomor Pendaftaran */}
        {forgotOpen && (
          <Modal
            title="Lupa Nomor Pendaftaran / VA"
            onClose={() => setForgotOpen(false)}
            footer={
              <Button kind="secondary" onClick={() => setForgotOpen(false)}>
                Tutup
              </Button>
            }
          >
            <p style={{ marginTop: 0, marginBottom: '1rem', color: '#555', fontSize: '0.88rem' }}>
              Temukan nomor pendaftaran dan Virtual Account melalui Email atau NIK yang Anda daftarkan.
            </p>
            <form onSubmit={handleRecover} style={{ display: 'grid', gap: '0.9rem', textAlign: 'left' }}>
              <Field label="EMAIL PENDAFTARAN" hint="Email aktif yang diisikan saat mengisi formulir">
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="nama@email.com"
                />
              </Field>
              <div style={{ textAlign: 'center', fontSize: '0.8rem', color: '#888', margin: '-0.3rem 0' }}>— ATAU —</div>
              <Field label="NIK (16 DIGIT)" hint="Nomor Induk Kependudukan calon mahasantri">
                <input
                  value={forgotNik}
                  inputMode="numeric"
                  maxLength={16}
                  onChange={(e) => setForgotNik(e.target.value.replace(/\D/g, ''))}
                  placeholder="35xxxxxxxxxxxxxx"
                />
              </Field>
              <Button type="submit" icon="search" className="full">
                Cari Data Pendaftaran
              </Button>
            </form>

            {forgotDone && (
              <div style={{ marginTop: '1.25rem' }}>
                {foundList.length === 0 ? (
                  <div className="notice error">
                    <Icon name="alert" />
                    <p>Tidak ditemukan pendaftaran dengan data tersebut. Pastikan Email atau NIK sesuai saat Anda mendaftar.</p>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: '0.6rem' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#135438' }}>
                      DITEMUKAN {foundList.length} DATA:
                    </span>
                    {foundList.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          border: '1px solid #c2e2d0',
                          borderRadius: 6,
                          padding: '0.75rem',
                          background: '#f9fcfb',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <div>
                          <strong style={{ display: 'block', color: '#135438' }}>{item.regNo}</strong>
                          <span style={{ fontSize: '0.82rem', color: '#333' }}>{item.name}</span>
                          <small style={{ display: 'block', color: '#666', fontSize: '0.75rem' }}>
                            VA: {fmtVA(item.va)}
                          </small>
                        </div>
                        <Button
                          kind="secondary"
                          onClick={() => {
                            setId(item.id)
                            setForgotOpen(false)
                          }}
                        >
                          Pilih &amp; Buka
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Modal>
        )}
      </main>
    </PublicShell>
  )
}

// ---------- Kuota ----------
export function QuotaScreen() {
  const { data, go } = useApp()
  const [campusTab, setCampusTab] = useState<Campus>('Ahmad Yani')

  const campusWaves = data.waves.filter((x) => (x.campus || 'Ahmad Yani') === campusTab)
  const active =
    campusWaves.find((x) => x.status === 'Aktif') ||
    data.waves.find((x) => x.status === 'Aktif' && (x.campus || 'Ahmad Yani') === campusTab)
  const w =
    campusWaves.find((x) => x.status === 'Aktif') ||
    campusWaves[0] ||
    displayWave(data)

  const ended = [...campusWaves]
    .filter((x) => x.status === 'Berakhir')
    .sort((a, b) => b.close.localeCompare(a.close))[0]
  const next = [...campusWaves]
    .filter((x) => x.status === 'Terjadwal')
    .sort((a, b) => a.open.localeCompare(b.open))[0]
  const anyLocked = w ? CATS.some((c) => remaining(data, w, c) <= 0) : false
  return (
    <PublicShell>
      <main className="public-main quota-page">
        <div className="public-title">
          <span>INFORMASI PENDAFTARAN</span>
          <h1>
            Sisa Kuota <em>Real Time</em>
          </h1>
          <p>Pantau ketersediaan kuota sebelum memilih kategori pendaftaran.</p>
        </div>

        {/* Tab Pemisahan Kampus */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.5rem' }}>
          <div className="seg">
            <button
              className={campusTab === 'Ahmad Yani' ? 'on' : ''}
              onClick={() => setCampusTab('Ahmad Yani')}
            >
              Kampus Ahmad Yani
            </button>
            <button
              className={campusTab === 'Gunung Anyar' ? 'on' : ''}
              onClick={() => setCampusTab('Gunung Anyar')}
            >
              Kampus Gunung Anyar
            </button>
          </div>
        </div>

        <div className="wave-ended">
          <div className="ended-icon">
            <Icon name="calendar" />
          </div>
          <div>
            {active ? (
              <>
                <StatusBadge>Pendaftaran Dibuka</StatusBadge>
                <h2>{active.name} sedang berlangsung</h2>
                <p>
                  Periode pendaftaran <strong>{fmtRange(active.open, active.close)}</strong>.
                </p>
              </>
            ) : (
              <>
                <StatusBadge tone="warning">Gelombang Berakhir</StatusBadge>
                <h2>{ended ? `${ended.name} telah berakhir` : 'Pendaftaran belum dibuka'}</h2>
                <p>
                  {next ? (
                    <>
                      Pendaftaran {next.name} akan dibuka pada{' '}
                      <strong>{fmtRange(next.open, next.close)}.</strong>
                    </>
                  ) : (
                    'Jadwal gelombang berikutnya belum tersedia.'
                  )}
                </p>
              </>
            )}
          </div>
          <Button disabled={!active} onClick={() => go('register')}>
            Daftar Sekarang
          </Button>
        </div>
        {w && (
          <section className="quota-section">
            <div className="section-head">
              <div>
                <span>KUOTA {w.name.toUpperCase()}</span>
                <h2>Pilih Kategori Pendaftaran</h2>
              </div>
              <div className="live-pill">
                <i />
                Diperbarui otomatis
              </div>
            </div>
            <div className="donut-grid">
              {CATS.map((c) => {
                const left = remaining(data, w, c)
                const locked = left <= 0
                const pct = w.quota[c]
                  ? Math.min(100, Math.round((filled(data, w, c) / w.quota[c]) * 100))
                  : 100
                return (
                  <div key={c} className={`donut-card ${locked ? 'locked' : ''}`}>
                    <div className="donut-head">
                      <div>
                        <h3>Mahasantri {c}</h3>
                        <p>
                          {locked ? (
                            'Kuota tidak tersedia'
                          ) : (
                            <>
                              Sisa <strong>{left}</strong> dari {w.quota[c]}
                            </>
                          )}
                        </p>
                      </div>
                      {locked && <StatusBadge tone="neutral">Terkunci</StatusBadge>}
                    </div>
                    <div
                      className="donut"
                      style={
                        {
                          '--pct': `${pct * 3.6}deg`,
                          '--donut': locked
                            ? '#A9B5AF'
                            : c.startsWith('Putra')
                              ? '#3B3A78'
                              : '#C2507A',
                        } as CSSProperties
                      }
                    >
                      <div>
                        {locked ? (
                          <Icon name="lock" size={28} />
                        ) : (
                          <>
                            <strong>{pct}%</strong>
                            <small>terisi</small>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
            {anyLocked && (
              <div className="glass-hint">
                <Icon name="lock" />
                <p>
                  <strong>Kategori terkunci tidak dapat dipilih pada formulir.</strong>
                  <span>
                    Silakan pilih kategori lain yang masih tersedia atau tunggu periode berikutnya.
                  </span>
                </p>
              </div>
            )}
          </section>
        )}
      </main>
    </PublicShell>
  )
}
