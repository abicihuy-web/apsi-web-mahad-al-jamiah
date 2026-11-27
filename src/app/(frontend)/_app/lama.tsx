'use client'
import { useState } from 'react'
import { DonutMini, PublicShell } from './public'
import { Button, Field, Icon, StatusBadge } from './ui'
import {
  fmtRange,
  remaining,
  rupiah,
  useApp,
  validateNew,
  type Category,
  type NewRegistrant,
} from './store'

export function RegisterLamaScreen() {
  const { data, route, go, addRegistrants } = useApp()
  const w = data.waves.find((x) => x.status === 'Aktif')
  const st = route.state ?? {}
  const [room, setRoom] = useState('')
  const [cont, setCont] = useState('')
  const [plan, setPlan] = useState<'Lunas' | 'Cicil 2×'>('Lunas')
  const [agree, setAgree] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const ok = st.name && st.nik && st.email && (st.gender === 'Putra' || st.gender === 'Putri')
  const cat = `${st.gender} Lama` as Category

  if (!ok || !w)
    return (
      <PublicShell>
        <main className="public-main confirmation-main">
          <div className="confirm-card">
            <h1>{w ? 'Data diri belum lengkap' : 'Pendaftaran Ditutup'}</h1>
            <p>
              {w
                ? 'Lengkapi data diri pada formulir pendaftaran, lalu pilih kategori Mahasantri Lama.'
                : 'Saat ini tidak ada gelombang yang aktif.'}
            </p>
            <div style={{ height: 18 }} />
            <Button icon="arrow" onClick={() => go(w ? 'register' : 'quota')}>
              {w ? 'Kembali ke Formulir' : 'Lihat Sisa Kuota'}
            </Button>
          </div>
        </main>
      </PublicShell>
    )

  const fee = data.settings.fee
  const left = remaining(data, w, cat)
  const submit = async () => {
    const n: NewRegistrant = {
      name: st.name,
      nik: st.nik,
      email: st.email ?? '',
      gender: st.gender as 'Putra',
      kind: 'Lama',
      contact: st.contact,
      waveId: w.id,
      track: 'Reguler',
      source: 'Online',
      payPlan: plan,
      room: room.trim(),
      continuity: cont,
    }
    const e: Record<string, string> = { ...validateNew(data, n) }
    if (!room.trim()) e.room = 'Kamar/asrama wajib diisi.'
    if (!cont) e.cont = 'Pilih status kelanjutan.'
    if (!agree) e.agree = 'Anda harus menyatakan data sudah benar.'
    setErrors(e)
    if (Object.keys(e).length) return
    const res = await addRegistrants([n])
    if (!res.ok) {
      setErrors({ ...(res.errors[0] ?? {}), submit: res.error ?? 'Pendaftaran gagal dikirim.' })
      return
    }
    go({ name: 'confirmation', id: res.created[0].id })
  }
  const locked = (v: string) => (
    <div className="ro-field">
      <span>{v}</span>
      <Icon name="lockk" size={15} />
    </div>
  )
  return (
    <PublicShell>
      <main className="public-main confirmation-main">
        <div className="lama-grid">
          <div className="reg-card lama">
            <span className="public-overline" style={{ color: '#667a70' }}>
              {w.name.toUpperCase()} • {fmtRange(w.open, w.close).toUpperCase()}
            </span>
            <h1>Formulir Mahasantri Lama</h1>
            <p className="reg-sub">
              Data diri terisi otomatis dari formulir sebelumnya dan tidak dapat diubah di sini.
            </p>
            <button
              className="back-link"
              style={{ marginBottom: 14 }}
              onClick={() => go('register')}
            >
              ← Ubah data diri
            </button>

            <h3 className="sub-h">Data Diri</h3>
            <div className="form-grid">
              <Field label="NAMA LENGKAP">{locked(st.name)}</Field>
              <Field label="NIK">{locked(st.nik)}</Field>
              <Field label="JENIS KELAMIN">
                {locked(st.gender === 'Putra' ? 'Putra (laki-laki)' : 'Putri (perempuan)')}
              </Field>
              <Field label="EMAIL">{locked(st.email)}</Field>
              <Field label="NOMOR KONTAK">{locked(st.contact)}</Field>
            </div>

            <h3 className="sub-h">Data Lanjutan</h3>
            <div className="form-grid">
              <Field label="KAMAR / ASRAMA *" error={errors.room}>
                <input
                  value={room}
                  onChange={(e) => {
                    setRoom(e.target.value)
                    setErrors((x) => ({ ...x, room: '' }))
                  }}
                  placeholder="Contoh: [KAMAR / ASRAMA]"
                />
              </Field>
              <Field label="STATUS KELANJUTAN *" error={errors.cont}>
                <select
                  value={cont}
                  onChange={(e) => {
                    setCont(e.target.value)
                    setErrors((x) => ({ ...x, cont: '' }))
                  }}
                >
                  <option value="">Pilih status</option>
                  <option>Melanjutkan tinggal</option>
                  <option disabled>[OPSI LAIN DARI SRS]</option>
                </select>
              </Field>
            </div>
            <div className="srs-note">
              <Icon name="alert" size={16} />
              <span>
                [FIELD TAMBAHAN DARI SRS] — akan ditambahkan setelah rincian SRS tersedia.
              </span>
            </div>

            <h3 className="sub-h">Biaya dan Skema Pembayaran</h3>
            <div className="plan-grid">
              <label className={`plan ${plan === 'Lunas' ? 'on' : ''}`}>
                <input
                  type="radio"
                  name="plan"
                  checked={plan === 'Lunas'}
                  onChange={() => setPlan('Lunas')}
                />
                <div>
                  <strong>Bayar lunas</strong>
                  <span>{rupiah(fee)}</span>
                  <small>Satu kali pembayaran</small>
                </div>
              </label>
              <label className={`plan ${plan === 'Cicil 2×' ? 'on' : ''}`}>
                <input
                  type="radio"
                  name="plan"
                  checked={plan === 'Cicil 2×'}
                  onChange={() => setPlan('Cicil 2×')}
                />
                <div>
                  <strong>Cicil 2×</strong>
                  <span>Rp 5.000.000 + Rp 3.000.000</span>
                  <small>Melalui Virtual Account</small>
                </div>
              </label>
            </div>

            <label className={`check ${errors.agree ? 'has-error' : ''}`}>
              <input
                type="checkbox"
                checked={agree}
                onChange={(e) => {
                  setAgree(e.target.checked)
                  setErrors((x) => ({ ...x, agree: '' }))
                }}
              />
              <span>Saya menyatakan data di atas benar.</span>
            </label>
            {errors.agree && <small className="field-error check-err">{errors.agree}</small>}
            {(errors.kind || errors.nik || errors.email || errors.submit) && (
              <div className="notice error" style={{ marginTop: 12 }}>
                <Icon name="alert" />
                <p>{errors.kind || errors.nik || errors.email || errors.submit}</p>
              </div>
            )}
            <div className="reg-actions">
              <Button kind="secondary" onClick={() => go('register')}>
                Batal
              </Button>
              <Button icon="arrow" disabled={left <= 0} onClick={submit}>
                Kirim Pendaftaran
              </Button>
            </div>
          </div>

          <aside className="lama-side">
            <div className="side-card">
              <span className="public-overline" style={{ color: '#667a70' }}>
                SISA KUOTA KATEGORI LAMA
              </span>
              <div className="side-donuts">
                <DonutMini cat="Putra Lama" w={w} data={data} />
                <DonutMini cat="Putri Lama" w={w} data={data} />
              </div>
              <small className="muted-p">
                Kategori Anda: <strong>Mahasantri {cat}</strong>{' '}
                {left <= 0 ? <StatusBadge tone="neutral">Terkunci</StatusBadge> : `(sisa ${left})`}
              </small>
            </div>
            <div className="side-card">
              <span className="public-overline" style={{ color: '#667a70' }}>
                RINGKASAN BIAYA
              </span>
              <div className="cost-line">
                <span>Biaya tinggal</span>
                <strong>{rupiah(fee)}/tahun</strong>
              </div>
              <div className="cost-line">
                <span>Skema</span>
                <strong>{plan}</strong>
              </div>
              <div className="cost-line">
                <span>Tagihan pertama</span>
                <strong>{plan === 'Lunas' ? rupiah(fee) : 'Rp 5.000.000'}</strong>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </PublicShell>
  )
}
