'use client'
import { useState } from 'react'
import { PublicShell } from './public'
import { Button, Field, Icon, Logo, Modal, useToast } from './ui'
import { ROLE_LABEL, useApp, type Role } from './store'

const ROLES: Role[] = ['admin', 'musyrifah', 'mahasantri', 'penguji']

const DEMO_HINTS: Record<Role, { id: string; pw: string }> = {
  admin: { id: 'admin@uinsa.ac.id', pw: 'admin123' },
  musyrifah: { id: 'musyrifah@uinsa.ac.id', pw: 'musyrifah123' },
  penguji: { id: 'penguji@uinsa.ac.id', pw: 'penguji123' },
  mahasantri: { id: 'mahasantri@uinsa.ac.id', pw: 'santri123' },
}

function ForgotModal({ onClose }: { onClose: () => void }) {
  const { forgotPassword } = useApp()
  const [id, setId] = useState('')
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    if (!id.trim()) return setErr('Masukkan email atau NIK.')
    setBusy(true)
    const r = await forgotPassword(id)
    setBusy(false)
    if (r.ok) setMsg(r.message ?? 'Permintaan diproses.')
    else setErr(r.error ?? 'Gagal memproses permintaan.')
  }
  return (
    <Modal
      title="Lupa Kata Sandi"
      onClose={onClose}
      footer={
        <>
          <Button kind="secondary" onClick={onClose}>
            {msg ? 'Tutup' : 'Batal'}
          </Button>
          {!msg && (
            <Button onClick={submit} disabled={busy}>
              {busy ? 'Mengirim…' : 'Kirim Kata Sandi Sementara'}
            </Button>
          )}
        </>
      }
    >
      {msg ? (
        <div className="notice ok">
          <Icon name="check" />
          <p>{msg}</p>
        </div>
      ) : (
        <>
          <div className="notice info" style={{ marginBottom: 14 }}>
            <Icon name="alert" />
            <p>
              Khusus Mahasantri: kata sandi sementara baru dikirim ke email yang Anda isi saat
              mendaftar. Akun Admin, Musyrifah, dan Penguji direset oleh Admin.
            </p>
          </div>
          <Field label="EMAIL ATAU NIK" error={err}>
            <input
              value={id}
              onChange={(e) => {
                setId(e.target.value)
                setErr('')
              }}
              placeholder="Email atau NIK pendaftaran"
            />
          </Field>
        </>
      )}
    </Modal>
  )
}

function PasswordInput({
  value,
  onChange,
  placeholder,
  bad,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  bad?: boolean
}) {
  const [show, setShow] = useState(false)
  return (
    <div className={`pw-wrap ${bad ? 'bad' : ''}`}>
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
      <button
        type="button"
        aria-label={show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
        onClick={() => setShow(!show)}
      >
        <Icon name={show ? 'eyeoff' : 'eye'} size={18} />
      </button>
    </div>
  )
}

export function LoginScreen() {
  const { login, go } = useApp()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [role, setRole] = useState<Role>('admin')
  const [id, setId] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [field, setField] = useState<Record<string, string>>({})
  const [forgot, setForgot] = useState(false)
  const submit = async () => {
    const f: Record<string, string> = {}
    if (!id.trim())
      f.id = role === 'mahasantri' ? 'Email atau NIK wajib diisi.' : 'Email wajib diisi.'
    if (!pw) f.pw = 'Kata sandi wajib diisi.'
    setField(f)
    setErr('')
    if (Object.keys(f).length) return
    setBusy(true)
    const r = await login(id, pw, role)
    setBusy(false)
    if (!r.ok) setErr(r.error ?? 'Gagal masuk.')
    else toast(`Berhasil masuk sebagai ${ROLE_LABEL[role]}.`)
  }
  return (
    <PublicShell>
      <main className="public-main confirmation-main auth-main">
        <div className="auth-card">
          <Logo />
          <h1>Masuk</h1>
          <p className="auth-sub">Pilih peran Anda lalu masukkan akun untuk melanjutkan.</p>
          <div className="seg-glass" role="tablist" aria-label="Pilih peran">
            {ROLES.map((r) => (
              <button
                key={r}
                role="tab"
                aria-selected={role === r}
                className={role === r ? 'on' : ''}
                onClick={() => {
                  setRole(r)
                  setErr('')
                  setField({})
                }}
              >
                {ROLE_LABEL[r]}
              </button>
            ))}
          </div>
          <div
            style={{
              margin: '14px 0 6px',
              padding: '9px 13px',
              background: 'rgb(255 255 255 / 0.18)',
              border: '1px solid rgb(255 255 255 / 0.35)',
              borderRadius: 12,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <small style={{ color: '#10261c', fontSize: 12 }}>
              Akun Demo: <strong>{DEMO_HINTS[role].id}</strong>
            </small>
            <button
              type="button"
              className="link"
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: 'var(--green-700)',
                textDecoration: 'underline',
              }}
              onClick={() => {
                setId(DEMO_HINTS[role].id)
                setPw(DEMO_HINTS[role].pw)
                setErr('')
                setField({})
              }}
            >
              Isi Otomatis
            </button>
          </div>
          {err && (
            <div className="notice error auth-alert">
              <Icon name="alert" />
              <p>{err}</p>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              submit()
            }}
            noValidate
          >
            <Field label={role === 'mahasantri' ? 'EMAIL ATAU NIK' : 'EMAIL'} error={field.id}>
              <input
                value={id}
                onChange={(e) => {
                  setId(e.target.value)
                  setErr('')
                  setField({ ...field, id: '' })
                }}
                placeholder={role === 'mahasantri' ? 'Email atau NIK' : 'nama@email.com'}
                autoComplete="username"
              />
            </Field>
            <Field label="KATA SANDI" error={field.pw}>
              <PasswordInput
                value={pw}
                onChange={(v) => {
                  setPw(v)
                  setErr('')
                  setField({ ...field, pw: '' })
                }}
                placeholder="Kata sandi"
                bad={!!field.pw || !!err}
              />
            </Field>
            <div className="auth-row">
              <button type="button" className="auth-link" onClick={() => setForgot(true)}>
                Lupa kata sandi?
              </button>
            </div>
            <Button type="submit" className="full" disabled={busy}>
              {busy ? 'Memeriksa…' : 'Masuk'}
            </Button>
          </form>
          <p className="auth-foot">
            Akun Mahasantri dibuat otomatis setelah pembayaran diverifikasi, lalu kredensial dikirim
            ke email pendaftaran.{' '}
            <button className="auth-link strong" onClick={() => go('register')}>
              Daftar sekarang
            </button>
          </p>
        </div>
      </main>
      {forgot && <ForgotModal onClose={() => setForgot(false)} />}
    </PublicShell>
  )
}
