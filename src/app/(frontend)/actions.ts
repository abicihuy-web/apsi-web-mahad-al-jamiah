'use server'
/* eslint-disable @typescript-eslint/no-explicit-any */
import { appAuth, type AppUser } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'
import {
  applyChanges,
  buildSnapshot,
  errorMessage,
  mapRegistrant,
  type Changes,
} from '@/lib/server/domain'
import { provisionAccount } from '@/lib/server/provision'
import { EMAIL_RE, validateRegistration, type RegInput } from '@/lib/server/registration'
import { randomBytes } from 'crypto'
import { sendCredentials } from '@/lib/server/email'

type Role = AppUser['role']
const asUser = (u: AppUser | null) => (u ?? undefined) as any

async function snapshotFor(user: AppUser | null) {
  const p = await getPayloadClient()
  const data = await buildSnapshot(p, user)
  return {
    session: user ? { id: user.id, role: user.role, email: user.email, name: user.name } : null,
    data,
  }
}

export async function getSnapshotAction() {
  return snapshotFor(await appAuth.currentUser())
}

export async function loginAction(input: { identifier: string; password: string; role: Role }) {
  const generic = 'Email/NIK atau kata sandi salah.'
  const id = (input.identifier ?? '').trim()
  if (!id || !input.password) return { ok: false as const, error: generic }
  const p = await getPayloadClient()
  let email = id.toLowerCase()
  if (/^\d{16}$/.test(id)) {
    const r = await p.find({
      collection: 'users',
      where: { nik: { equals: id } },
      limit: 1,
      depth: 0,
      overrideAccess: true, // hanya untuk memetakan NIK -> email saat masuk
    })
    email = (r.docs[0] as any)?.email ?? ''
  }
  if (!email) return { ok: false as const, error: generic }
  try {
    const user = await appAuth.login(email, input.password)
    if (user.role !== input.role) {
      await appAuth.logout()
      const label = {
        admin: 'Admin',
        musyrifah: 'Musyrifah',
        penguji: 'Penguji',
        mahasantri: 'Mahasantri',
      }
      return {
        ok: false as const,
        error: `Akun ini terdaftar sebagai ${label[user.role]}, bukan ${label[input.role]}.`,
      }
    }
    return { ok: true as const, ...(await snapshotFor(user)) }
  } catch {
    return { ok: false as const, error: generic }
  }
}

export async function logoutAction() {
  await appAuth.logout()
  return snapshotFor(null)
}

export async function syncAction(changes: Changes) {
  const user = await appAuth.currentUser()
  if (!user) return { ok: false as const, error: 'Sesi berakhir. Silakan masuk kembali.' }
  const p = await getPayloadClient()
  try {
    const idMap = await applyChanges(p, user, changes)
    return { ok: true as const, idMap, ...(await snapshotFor(user)) }
  } catch (e) {
    return { ok: false as const, error: errorMessage(e) }
  }
}

/** Pendaftaran: publik (satu formulir) atau oleh Admin (input manual / impor). */
export async function registerAction(
  list: (RegInput & { letter?: string; payPlan?: string; room?: string; continuity?: string })[],
  mode: 'public' | 'manual' | 'import',
) {
  const user = await appAuth.currentUser()
  if (mode !== 'public' && user?.role !== 'admin')
    return {
      ok: false as const,
      error: 'Hanya Admin yang dapat melakukan input manual atau impor.',
      errors: {},
    }
  if (mode === 'public' && list.length !== 1)
    return { ok: false as const, error: 'Permintaan tidak valid.', errors: {} }
  if (list.length > 500)
    return { ok: false as const, error: 'Maksimal 500 baris per impor.', errors: {} }
  const p = await getPayloadClient()
  const errors: Record<number, Record<string, string>> = {}
  const pending: RegInput[] = []
  for (let i = 0; i < list.length; i++) {
    const e = await validateRegistration(p, list[i], pending)
    if (Object.keys(e).length) errors[i] = e
    else pending.push(list[i])
  }
  if (Object.keys(errors).length) return { ok: false as const, error: 'Data tidak valid.', errors }
  const created: any[] = []
  try {
    for (const n of list) {
      const doc = await p.create({
        collection: 'registrants',
        data: {
          name: n.name.trim(),
          nik: n.nik,
          email: n.email.trim().toLowerCase(),
          gender: n.gender as any,
          kind: n.kind as any,
          contact: n.contact.trim(),
          wave: n.waveId,
          track: n.track as any,
          origin: n.origin?.trim() ?? '',
          letter: n.letter ?? '',
          source: mode === 'public' ? 'Online' : mode === 'manual' ? 'Manual' : 'Impor',
          payPlan: n.payPlan as any,
          room: n.room,
          continuity: n.continuity,
        },
        depth: 0,
        user: asUser(user),
        overrideAccess: false,
      })
      created.push(mapRegistrant(doc as any))
    }
  } catch (e) {
    return { ok: false as const, error: errorMessage(e), errors: {}, created }
  }
  return { ok: true as const, created, errors: {} }
}

/** Pencarian publik: wajib cocok No. Pendaftaran + NIK agar data tidak bocor lewat tebakan nomor. */
export async function lookupAction(regNo: string, nik: string) {
  const p = await getPayloadClient()
  const r = await p.find({
    collection: 'registrants',
    where: {
      and: [
        { regNo: { equals: (regNo ?? '').trim().toUpperCase() } },
        { nik: { equals: (nik ?? '').trim() } },
      ],
    },
    limit: 1,
    depth: 0,
    overrideAccess: true, // identitas dibuktikan dengan pasangan No. Reg + NIK
  })
  const d = r.docs[0] as any
  if (!d) return { ok: false as const, error: 'Nomor pendaftaran dan NIK tidak cocok.' }
  return { ok: true as const, registrant: mapRegistrant(d) }
}

export async function submitProofAction(regNo: string, nik: string, fileName: string) {
  const found = await lookupAction(regNo, nik)
  if (!found.ok) return found
  const r = found.registrant
  if (r.status !== 'Menunggu Pembayaran')
    return { ok: false as const, error: 'Bukti pembayaran tidak dapat diunggah pada status ini.' }
  const p = await getPayloadClient()
  const doc = await p.update({
    collection: 'registrants',
    id: r.id,
    data: { proof: String(fileName).slice(0, 200), status: 'Menunggu Verifikasi' },
    depth: 0,
    overrideAccess: true, // hanya dua kolom ini, setelah identitas cocok
  })
  return { ok: true as const, registrant: mapRegistrant(doc as any) }
}

export async function verifyPaymentAction(registrantId: string, note: string) {
  const user = await appAuth.currentUser()
  if (user?.role !== 'admin')
    return { ok: false as const, error: 'Hanya Admin yang dapat memverifikasi pembayaran.' }
  const p = await getPayloadClient()
  const res = await provisionAccount(p, user, registrantId, { verify: true, note })
  if (!res.ok) return res
  return {
    ok: true as const,
    emailStatus: res.emailStatus,
    emailError: res.emailError,
    ...(await snapshotFor(user)),
  }
}

export async function resendCredentialsAction(registrantId: string) {
  const user = await appAuth.currentUser()
  if (user?.role !== 'admin')
    return { ok: false as const, error: 'Hanya Admin yang dapat mengirim ulang kredensial.' }
  const p = await getPayloadClient()
  const res = await provisionAccount(p, user, registrantId, { verify: false })
  if (!res.ok) return res
  return {
    ok: true as const,
    emailStatus: res.emailStatus,
    emailError: res.emailError,
    ...(await snapshotFor(user)),
  }
}

/** Lupa kata sandi Mahasantri: kirim kata sandi sementara baru ke email pendaftaran (dibatasi 5 menit). */
export async function forgotPasswordAction(identifier: string) {
  const generic = {
    ok: true as const,
    message: 'Jika akun terdaftar, kata sandi sementara baru telah dikirim ke email pendaftaran.',
  }
  const id = (identifier ?? '').trim().toLowerCase()
  if (!id) return { ok: false as const, error: 'Masukkan email atau NIK.' }
  const p = await getPayloadClient()
  const r = await p.find({
    collection: 'users',
    where: /^\d{16}$/.test(id) ? { nik: { equals: id } } : { email: { equals: id } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const u = r.docs[0] as any
  if (!u || u.role !== 'mahasantri' || !u.registrant) return generic
  const reg = (await p.findByID({
    collection: 'registrants',
    id: String(u.registrant),
    depth: 0,
    overrideAccess: true,
  })) as any
  if (reg.emailSentAt && Date.now() - new Date(reg.emailSentAt).getTime() < 5 * 60e3) return generic
  const password = randomBytes(9).toString('base64url')
  await p.update({
    collection: 'users',
    id: u.id,
    data: { password },
    depth: 0,
    overrideAccess: true,
  })
  const sent = await sendCredentials({
    to: u.email,
    name: u.name,
    regNo: reg.regNo,
    password,
    reissued: true,
  })
  await p.update({
    collection: 'registrants',
    id: reg.id,
    data: {
      emailStatus: sent.ok ? 'Terkirim' : 'Gagal',
      emailError: sent.ok ? '' : sent.error,
      ...(sent.ok ? { emailSentAt: new Date().toISOString() } : {}),
    },
    depth: 0,
    overrideAccess: true,
  })
  return generic
}

export async function changePasswordAction(oldPassword: string, newPassword: string) {
  const user = await appAuth.currentUser()
  if (!user) return { ok: false as const, error: 'Sesi berakhir. Silakan masuk kembali.' }
  if ((newPassword ?? '').length < 8)
    return { ok: false as const, error: 'Kata sandi baru minimal 8 karakter.' }
  const p = await getPayloadClient()
  try {
    await p.login({ collection: 'users', data: { email: user.email, password: oldPassword } })
  } catch {
    return { ok: false as const, error: 'Kata sandi lama salah.' }
  }
  await p.update({
    collection: 'users',
    id: user.id,
    data: { password: newPassword },
    depth: 0,
    user: asUser(user),
    overrideAccess: false,
  })
  // Token lama tetap sah sampai kedaluwarsa; terbitkan sesi baru.
  await appAuth.login(user.email, newPassword)
  return { ok: true as const }
}

export async function createStaffAction(input: {
  name: string
  email: string
  password: string
  role: Role
}) {
  const user = await appAuth.currentUser()
  if (user?.role !== 'admin')
    return { ok: false as const, error: 'Hanya Admin yang dapat menambah akun.' }
  if (input.role === 'mahasantri')
    return {
      ok: false as const,
      error: 'Akun Mahasantri dibuat otomatis setelah pembayaran diverifikasi.',
    }
  if (!EMAIL_RE.test(input.email ?? ''))
    return { ok: false as const, error: 'Format email tidak valid.' }
  if ((input.password ?? '').length < 8)
    return { ok: false as const, error: 'Kata sandi minimal 8 karakter.' }
  const p = await getPayloadClient()
  try {
    await p.create({
      collection: 'users',
      data: {
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        password: input.password,
        role: input.role,
      },
      depth: 0,
      user: asUser(user),
      overrideAccess: false,
    })
  } catch (e) {
    return { ok: false as const, error: errorMessage(e) }
  }
  return { ok: true as const, ...(await snapshotFor(user)) }
}
