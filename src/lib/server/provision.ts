/* eslint-disable @typescript-eslint/no-explicit-any */
import { randomBytes } from 'crypto'
import type { Payload } from 'payload'
import type { AppUser } from '../app-auth'
import { sendCredentials } from './email'
import { idOf } from './domain'

const tempPassword = () => randomBytes(9).toString('base64url')

export type ProvisionResult =
  | { ok: true; emailStatus: 'Terkirim' | 'Gagal'; emailError: string }
  | { ok: false; error: string }

/**
 * Verifikasi pembayaran -> buat/aktifkan akun Mahasantri -> kirim kredensial ke email pendaftaran.
 * `verify=false` dipakai untuk kirim ulang (menerbitkan kata sandi sementara baru).
 * Kata sandi sementara hanya ada di memori server dan di badan email.
 */
export async function provisionAccount(
  p: Payload,
  admin: AppUser,
  registrantId: string,
  opts: { verify: boolean; note?: string },
): Promise<ProvisionResult> {
  const as = { user: admin as any, overrideAccess: false as const }
  const reg = (await p
    .findByID({ collection: 'registrants', id: registrantId, depth: 0, ...as })
    .catch(() => null)) as any
  if (!reg) return { ok: false, error: 'Pendaftar tidak ditemukan.' }
  if (!opts.verify && reg.status !== 'Terverifikasi')
    return {
      ok: false,
      error: 'Kredensial hanya dapat dikirim ulang untuk pendaftar terverifikasi.',
    }
  if (!reg.email) return { ok: false, error: 'Pendaftar belum memiliki email.' }

  const email = String(reg.email).trim().toLowerCase()
  const password = tempPassword()
  const byEmail = (
    await p.find({
      collection: 'users',
      where: { email: { equals: email } },
      limit: 1,
      depth: 0,
      ...as,
    })
  ).docs[0] as any
  let userId: string
  try {
    if (byEmail) {
      if (
        byEmail.role !== 'mahasantri' ||
        (byEmail.registrant && idOf(byEmail.registrant) !== registrantId)
      )
        return {
          ok: false,
          error: 'Email ini sudah dipakai akun lain. Perbarui email pendaftar terlebih dahulu.',
        }
      await p.update({
        collection: 'users',
        id: byEmail.id,
        data: {
          password,
          name: reg.name,
          nik: reg.nik,
          phone: reg.contact,
          registrant: registrantId,
        },
        depth: 0,
        ...as,
      })
      userId = String(byEmail.id)
    } else {
      const u = (await p.create({
        collection: 'users',
        data: {
          email,
          password,
          role: 'mahasantri',
          name: reg.name,
          nik: reg.nik,
          phone: reg.contact,
          registrant: registrantId,
        },
        depth: 0,
        ...as,
      })) as any
      userId = String(u.id)
    }
    if (opts.verify)
      await p.update({
        collection: 'registrants',
        id: registrantId,
        data: {
          status: 'Terverifikasi',
          note: opts.note ?? reg.note ?? '',
          verifiedAt: new Date().toISOString(),
          user: userId,
        },
        context: { verifyFlow: true },
        depth: 0,
        ...as,
      })
    else
      await p.update({
        collection: 'registrants',
        id: registrantId,
        data: { user: userId },
        depth: 0,
        ...as,
      })
  } catch (e: any) {
    return {
      ok: false,
      error: e?.data?.errors?.[0]?.message ?? e?.message ?? 'Gagal membuat akun.',
    }
  }

  const sent = await sendCredentials({
    to: email,
    name: reg.name,
    regNo: reg.regNo,
    password,
    reissued: !opts.verify,
  })
  const emailError = sent.ok ? '' : sent.error
  await p.update({
    collection: 'registrants',
    id: registrantId,
    data: {
      emailStatus: sent.ok ? 'Terkirim' : 'Gagal',
      emailError,
      emailSentAt: sent.ok ? new Date().toISOString() : (reg.emailSentAt ?? null),
    },
    depth: 0,
    ...as,
  })
  return { ok: true, emailStatus: sent.ok ? 'Terkirim' : 'Gagal', emailError }
}
