import type { Payload } from 'payload'

export const CAT_KEY: Record<string, string> = {
  'Putra Baru': 'putraBaru',
  'Putri Baru': 'putriBaru',
  'Putra Lama': 'putraLama',
  'Putri Lama': 'putriLama',
}

export interface RegInput {
  name: string
  nik: string
  email: string
  gender: string
  kind: string
  contact: string
  waveId: string
  track: string
  origin?: string
}

type Doc = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Jumlah terisi per gelombang/kategori (hanya hitungan, tanpa membuka data pendaftar). */
export async function countFilled(p: Payload, waveId: string, gender: string, kind: string) {
  const r = await p.count({
    collection: 'registrants',
    where: {
      and: [
        { wave: { equals: waveId } },
        { gender: { equals: gender } },
        { kind: { equals: kind } },
        { status: { not_equals: 'Ditolak' } },
      ],
    },
    overrideAccess: true,
  })
  return r.totalDocs
}

export async function validateRegistration(
  p: Payload,
  n: RegInput,
  pendingInBatch: RegInput[] = [],
): Promise<Record<string, string>> {
  const e: Record<string, string> = {}
  if (!n.name || n.name.trim().length < 3) e.name = 'Nama lengkap wajib diisi (minimal 3 karakter).'
  if (!/^\d{16}$/.test(n.nik ?? '')) e.nik = 'NIK harus terdiri dari 16 digit angka.'
  else {
    const dup = await p.count({
      collection: 'registrants',
      where: { and: [{ nik: { equals: n.nik } }, { status: { not_equals: 'Ditolak' } }] },
      overrideAccess: true,
    })
    if (dup.totalDocs > 0 || pendingInBatch.some((x) => x.nik === n.nik))
      e.nik = 'NIK sudah terdaftar.'
  }
  if (!EMAIL_RE.test((n.email ?? '').trim()))
    e.email = 'Email wajib diisi dengan format yang valid.'
  if (!/^(\+62|62|0)8\d{7,12}$/.test((n.contact ?? '').replace(/[\s-]/g, '')))
    e.contact = 'Format nomor kontak tidak valid (contoh: 08123456789).'
  if (!['Putra', 'Putri'].includes(n.gender)) e.gender = 'Jenis kelamin wajib dipilih.'
  if (!['Baru', 'Lama'].includes(n.kind)) e.kind = 'Jenis pendaftar tidak valid.'
  if (!['Reguler', 'MUI Jatim'].includes(n.track)) e.track = 'Jalur tidak valid.'
  if (!n.waveId) e.waveId = 'Gelombang wajib dipilih.'
  else if (!e.gender && !e.kind) {
    let w: Doc | null = null
    try {
      w = await p.findByID({ collection: 'waves', id: n.waveId, depth: 0, overrideAccess: true })
    } catch {
      w = null
    }
    if (!w) e.waveId = 'Gelombang tidak ditemukan.'
    else {
      const cat = `${n.gender} ${n.kind}`
      const key = CAT_KEY[cat]
      const filled = (w.base?.[key] ?? 0) + (await countFilled(p, n.waveId, n.gender, n.kind))
      const extra = pendingInBatch.filter(
        (x) => x.waveId === n.waveId && x.gender === n.gender && x.kind === n.kind,
      ).length
      if ((w.quota?.[key] ?? 0) - filled - extra <= 0) e.kind = `Kuota ${cat} sudah penuh.`
    }
  }
  if (n.track === 'MUI Jatim') {
    if (!n.origin?.trim()) e.origin = 'Asal rekomendasi wajib diisi untuk jalur MUI Jatim.'
    const s = (await p.findGlobal({ slug: 'settings', overrideAccess: true })) as Doc
    if (s.muiQuota !== null && s.muiQuota !== undefined) {
      const used = await p.count({
        collection: 'registrants',
        where: { and: [{ track: { equals: 'MUI Jatim' } }, { status: { not_equals: 'Ditolak' } }] },
        overrideAccess: true,
      })
      const extra = pendingInBatch.filter((x) => x.track === 'MUI Jatim').length
      if (used.totalDocs + extra >= s.muiQuota) e.track = 'Kuota jalur MUI Jatim sudah penuh.'
    }
  }
  return e
}
