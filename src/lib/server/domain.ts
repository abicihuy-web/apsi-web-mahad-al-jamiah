/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Payload } from 'payload'
import type { AppUser } from '../app-auth'
import { CAT_KEY, countFilled } from './registration'

type Doc = Record<string, any>
const CATS = ['Putra Baru', 'Putri Baru', 'Putra Lama', 'Putri Lama']

export const idOf = (v: any): string =>
  v && typeof v === 'object' ? String(v.id) : v ? String(v) : ''
const ids = (v: any): string[] => (Array.isArray(v) ? v.map(idOf).filter(Boolean) : [])
const quotaFrom = (g: Doc = {}) => Object.fromEntries(CATS.map((c) => [c, g?.[CAT_KEY[c]] ?? 0]))
const quotaTo = (g: Doc = {}) =>
  Object.fromEntries(CATS.map((c) => [CAT_KEY[c], Number(g?.[c] ?? 0)]))

export const mapWave = (d: Doc) => ({
  id: String(d.id),
  name: d.name,
  open: d.open,
  close: d.close,
  status: d.status,
  quota: quotaFrom(d.quota),
  base: quotaFrom(d.base),
})
export const mapRegistrant = (d: Doc) => ({
  id: String(d.id),
  regNo: d.regNo ?? '',
  name: d.name,
  nik: d.nik,
  email: d.email ?? '',
  gender: d.gender,
  kind: d.kind,
  contact: d.contact,
  waveId: idOf(d.wave),
  track: d.track,
  origin: d.origin ?? '',
  letter: d.letter ?? '',
  source: d.source ?? 'Online',
  status: d.status,
  va: d.va ?? '',
  deadline: d.deadline ?? '',
  proof: d.proof ?? '',
  note: d.note ?? '',
  createdAt: d.createdAt,
  payPlan: d.payPlan ?? undefined,
  room: d.room ?? undefined,
  continuity: d.continuity ?? undefined,
  emailStatus: d.emailStatus ?? 'Belum dikirim',
  emailError: d.emailError ?? '',
  emailSentAt: d.emailSentAt ?? '',
  accountId: idOf(d.user),
})
export const mapAccount = (d: Doc) => ({
  id: String(d.id),
  role: d.role,
  email: d.email,
  name: d.name,
  nik: d.nik ?? undefined,
  phone: d.phone ?? undefined,
})
const mapSettings = (s: Doc) => ({
  payHours: s.payHours ?? 24,
  reminderHours: s.reminderHours ?? 6,
  muiQuota: s.muiQuota ?? null,
  mou: s.mou ?? '',
  fee: s.fee ?? 8000000,
  criteria: (s.criteria ?? []).map((c: Doc) => ({ name: c.name, weight: c.weight })),
})

/** Pendaftar yang boleh diketahui publik oleh pemiliknya (setelah cocok NIK + No. Reg). */
export const publicRegistrant = mapRegistrant

export async function usedCounts(p: Payload, waves: Doc[]) {
  const used: Record<string, Record<string, number>> = {}
  for (const w of waves) {
    used[w.id] = {}
    for (const c of CATS) {
      const [g, k] = c.split(' ')
      used[w.id][c] = await countFilled(p, String(w.id), g, k)
    }
  }
  const mui = await p.count({
    collection: 'registrants',
    where: { and: [{ track: { equals: 'MUI Jatim' } }, { status: { not_equals: 'Ditolak' } }] },
    overrideAccess: true,
  })
  return { used, muiUsed: mui.totalDocs }
}

export async function buildSnapshot(p: Payload, user: AppUser | null) {
  const find = async (collection: any) =>
    (
      await p.find({
        collection,
        pagination: false,
        depth: 0,
        user: user as any,
        overrideAccess: false,
      })
    ).docs as Doc[]
  const settingsDoc = (await p.findGlobal({
    slug: 'settings',
    depth: 0,
    overrideAccess: true,
  })) as Doc
  const waves = (
    await p.find({
      collection: 'waves',
      pagination: false,
      depth: 0,
      sort: 'open',
      overrideAccess: true,
    })
  ).docs as Doc[]
  const counts = await usedCounts(p, waves)
  const base = {
    waves: waves.map(mapWave),
    settings: mapSettings(settingsDoc),
    syahadahSeq: settingsDoc.syahadahSeq ?? 0,
    ...counts,
  }
  if (!user) {
    return {
      ...base,
      seq: 0,
      accounts: [],
      registrants: [],
      activities: [],
      setoran: [],
      exams: [],
      results: [],
      checkins: [],
      targets: {},
      groups: {},
    }
  }
  const [users, regs, acts, atts, setoran, exams, entries, results, checkins] = await Promise.all([
    find('users'),
    find('registrants'),
    find('activities'),
    find('attendances'),
    find('setoran'),
    find('exams'),
    find('exam-entries'),
    find('exam-results'),
    find('checkins'),
  ])
  const targets: Record<string, string> = {}
  const groups: Record<string, string> = {}
  regs.forEach((r) => {
    if (r.targetJuz) targets[r.id] = r.targetJuz
    if (r.musyrifah) groups[r.id] = idOf(r.musyrifah)
  })
  // Penerima kredensial tidak pernah dikirim: kata sandi sementara tidak disimpan di dokumen.
  return {
    ...base,
    seq: regs.length,
    accounts: users.map(mapAccount),
    registrants: regs.map(mapRegistrant),
    activities: acts.map((a) => ({
      id: String(a.id),
      name: a.name,
      type: a.type,
      date: a.date,
      time: a.time,
      place: a.place ?? '',
      picId: idOf(a.pic),
      participants: ids(a.participants),
      quota: a.quota ?? null,
      note: a.note ?? '',
      attendance: Object.fromEntries(
        atts
          .filter((x) => idOf(x.activity) === String(a.id))
          .map((x) => [idOf(x.registrant), x.status]),
      ),
    })),
    setoran: setoran.map((s) => ({
      id: String(s.id),
      regId: idOf(s.registrant),
      surah: s.surah,
      from: s.from,
      to: s.to,
      date: s.date,
      listener: s.listener ?? '',
      quality: s.quality,
    })),
    exams: exams.map((e) => {
      const mine = entries.filter((x) => idOf(x.exam) === String(e.id))
      return {
        id: String(e.id),
        kind: e.kind,
        date: e.date,
        session: e.session,
        place: e.place ?? '',
        material: e.material ?? '',
        examinerId: idOf(e.examiner),
        quota: e.quota ?? null,
        participants: ids(e.participants),
        queue: Object.fromEntries(mine.map((x) => [idOf(x.registrant), x.queue ?? 'Belum'])),
        attendance: Object.fromEntries(
          mine
            .filter((x) => x.attendance && x.attendance !== 'Belum dicatat')
            .map((x) => [idOf(x.registrant), x.attendance]),
        ),
      }
    }),
    results: results.map((r) => ({
      id: String(r.id),
      examId: idOf(r.exam),
      regId: idOf(r.registrant),
      scores: r.scores ?? [],
      total: r.total,
      passed: !!r.passed,
      note: r.note ?? '',
      at: r.at ?? '',
      syahadahNo: r.syahadahNo ?? '',
      syahadahDate: r.syahadahDate ?? '',
    })),
    checkins: checkins.map((c) => ({
      id: String(c.id),
      regId: idOf(c.registrant),
      at: c.at,
      by: c.by ?? '',
    })),
    targets,
    groups,
  }
}

/* ------------------------------------------------------------------ */
/* Sinkronisasi perubahan klien -> Payload (selalu atas nama pengguna) */
/* ------------------------------------------------------------------ */

export interface Changes {
  waves?: { upsert: Doc[]; remove: string[] }
  registrants?: { upsert: Doc[] }
  activities?: { upsert: Doc[]; remove: string[] }
  setoran?: { upsert: Doc[]; remove: string[] }
  exams?: { upsert: Doc[]; remove: string[] }
  results?: { upsert: Doc[]; remove: string[] }
  checkins?: { upsert: Doc[]; remove: string[] }
  targets?: Record<string, string | null>
  groups?: Record<string, string | null>
  settings?: Doc
  syahadahSeq?: number
}

const isTemp = (id: string) => id.startsWith('tmp_')

export function errorMessage(e: any): string {
  const first = e?.data?.errors?.[0]?.message
  return first ?? e?.message ?? 'Terjadi kesalahan pada server.'
}

export async function applyChanges(p: Payload, user: AppUser, ch: Changes) {
  const idMap: Record<string, string> = {}
  const m = (id: string | null | undefined) => (id ? (idMap[id] ?? id) : id)
  const opts = { user: user as any, overrideAccess: false as const }
  const same = (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b)

  const save = async (collection: any, id: string, data: Doc, existing?: Doc | null) => {
    if (isTemp(id)) {
      const doc = (await p.create({ collection, data, depth: 0, ...opts })) as Doc
      idMap[id] = String(doc.id)
      return doc
    }
    return (await p.update({ collection, id, data, depth: 0, ...opts })) as Doc
  }
  const getExisting = async (collection: any, id: string) =>
    isTemp(id)
      ? null
      : ((await p.findByID({ collection, id, depth: 0, ...opts }).catch(() => null)) as Doc | null)
  const patchOf = (next: Doc, prev: Doc | null) =>
    prev ? Object.fromEntries(Object.entries(next).filter(([k, v]) => !same(v, prev[k]))) : next

  // gelombang
  for (const id of ch.waves?.remove ?? []) await p.delete({ collection: 'waves', id, ...opts })
  for (const w of ch.waves?.upsert ?? []) {
    const ex = await getExisting('waves', w.id)
    const data = {
      name: w.name,
      open: w.open,
      close: w.close,
      status: w.status,
      quota: quotaTo(w.quota),
      base: quotaTo(w.base),
    }
    if (!ex || Object.keys(patchOf(data, ex)).length) await save('waves', w.id, data, ex)
  }

  // pengaturan
  if (ch.settings || ch.syahadahSeq !== undefined) {
    const data: Doc = {}
    if (ch.settings) {
      const s = ch.settings
      Object.assign(data, {
        payHours: s.payHours,
        reminderHours: s.reminderHours,
        muiQuota: s.muiQuota,
        mou: s.mou,
        fee: s.fee,
        criteria: s.criteria,
      })
    }
    if (ch.syahadahSeq !== undefined) data.syahadahSeq = ch.syahadahSeq
    await p.updateGlobal({ slug: 'settings', data, depth: 0, ...opts })
  }

  // pendaftar: hanya perubahan kolom yang diizinkan (pembuatan lewat tindakan khusus)
  const regFields: Record<string, string> = {
    name: 'name',
    contact: 'contact',
    email: 'email',
    origin: 'origin',
    letter: 'letter',
    track: 'track',
    status: 'status',
    note: 'note',
    proof: 'proof',
    payPlan: 'payPlan',
    room: 'room',
    continuity: 'continuity',
  }
  for (const r of ch.registrants?.upsert ?? []) {
    if (isTemp(r.id)) throw new Error('Pendaftar baru harus dibuat melalui formulir pendaftaran.')
    const ex = await getExisting('registrants', r.id)
    if (!ex) throw new Error('Pendaftar tidak ditemukan.')
    const prev = mapRegistrant(ex) as Doc
    const data: Doc = {}
    for (const [k, col] of Object.entries(regFields))
      if (!same(r[k], prev[k])) data[col] = r[k] ?? null
    if (r.waveId !== prev.waveId) data.wave = r.waveId
    if (Object.keys(data).length)
      await p.update({ collection: 'registrants', id: r.id, data, depth: 0, ...opts })
  }
  for (const [regId, v] of Object.entries(ch.targets ?? {}))
    await p.update({
      collection: 'registrants',
      id: m(regId)!,
      data: { targetJuz: v },
      depth: 0,
      ...opts,
    })
  for (const [regId, v] of Object.entries(ch.groups ?? {}))
    await p.update({
      collection: 'registrants',
      id: m(regId)!,
      data: { musyrifah: v },
      depth: 0,
      ...opts,
    })

  // kegiatan + presensi
  for (const id of ch.activities?.remove ?? []) {
    await p.delete({ collection: 'attendances', where: { activity: { equals: id } }, ...opts })
    await p.delete({ collection: 'activities', id, ...opts })
  }
  for (const a of ch.activities?.upsert ?? []) {
    const ex = await getExisting('activities', a.id)
    const data = {
      name: a.name,
      type: a.type,
      date: a.date,
      time: a.time,
      place: a.place,
      pic: m(a.picId),
      participants: (a.participants ?? []).map(m),
      quota: a.quota ?? null,
      note: a.note ?? '',
    }
    const exMapped = ex ? { ...ex, pic: idOf(ex.pic), participants: ids(ex.participants) } : null
    const doc =
      !ex || Object.keys(patchOf(data, exMapped)).length
        ? await save('activities', a.id, data, exMapped)
        : ex
    const actId = String(doc.id)
    const cur = (
      await p.find({
        collection: 'attendances',
        where: { activity: { equals: actId } },
        pagination: false,
        depth: 0,
        ...opts,
      })
    ).docs as Doc[]
    const want: Record<string, string> = Object.fromEntries(
      Object.entries(a.attendance ?? {}).map(([k, v]) => [m(k)!, v as string]),
    )
    for (const c of cur) {
      const rid = idOf(c.registrant)
      if (!(rid in want)) await p.delete({ collection: 'attendances', id: c.id, ...opts })
      else if (want[rid] !== c.status)
        await p.update({
          collection: 'attendances',
          id: c.id,
          data: { status: want[rid] as any },
          depth: 0,
          ...opts,
        })
    }
    const have = new Set(cur.map((c) => idOf(c.registrant)))
    for (const [rid, status] of Object.entries(want))
      if (!have.has(rid))
        await p.create({
          collection: 'attendances',
          data: { activity: actId, registrant: rid, status: status as any },
          depth: 0,
          ...opts,
        })
  }

  // setoran
  for (const id of ch.setoran?.remove ?? []) await p.delete({ collection: 'setoran', id, ...opts })
  for (const s of ch.setoran?.upsert ?? []) {
    const ex = await getExisting('setoran', s.id)
    const data = {
      registrant: m(s.regId),
      surah: s.surah,
      from: s.from,
      to: s.to,
      date: s.date,
      listener: s.listener,
      quality: s.quality,
    }
    const exMapped = ex ? { ...ex, registrant: idOf(ex.registrant) } : null
    if (!ex || Object.keys(patchOf(data, exMapped)).length)
      await save('setoran', s.id, data, exMapped)
  }

  // ujian + peserta (kehadiran & antrean)
  for (const id of ch.exams?.remove ?? []) {
    await p.delete({ collection: 'exam-results', where: { exam: { equals: id } }, ...opts })
    await p.delete({ collection: 'exam-entries', where: { exam: { equals: id } }, ...opts })
    await p.delete({ collection: 'exams', id, ...opts })
  }
  for (const e of ch.exams?.upsert ?? []) {
    const ex = await getExisting('exams', e.id)
    const parts = (e.participants ?? []).map(m) as string[]
    const data = {
      kind: e.kind,
      date: e.date,
      session: e.session,
      place: e.place,
      material: e.material,
      examiner: m(e.examinerId) || null,
      quota: e.quota ?? null,
      participants: parts,
    }
    const exMapped = ex
      ? { ...ex, examiner: idOf(ex.examiner) || null, participants: ids(ex.participants) }
      : null
    const doc =
      !ex || Object.keys(patchOf(data, exMapped)).length
        ? await save('exams', e.id, data, exMapped)
        : ex
    const examId = String(doc.id)
    const cur = (
      await p.find({
        collection: 'exam-entries',
        where: { exam: { equals: examId } },
        pagination: false,
        depth: 0,
        ...opts,
      })
    ).docs as Doc[]
    for (const c of cur)
      if (!parts.includes(idOf(c.registrant)))
        await p.delete({ collection: 'exam-entries', id: c.id, ...opts })
    for (const rid of parts) {
      const qRaw =
        e.queue?.[rid] ??
        e.queue?.[Object.keys(idMap).find((k) => idMap[k] === rid) ?? ''] ??
        'Belum'
      const aRaw = e.attendance?.[rid] ?? 'Belum dicatat'
      const c = cur.find((x) => idOf(x.registrant) === rid)
      if (!c)
        await p.create({
          collection: 'exam-entries',
          data: { exam: examId, registrant: rid, queue: qRaw, attendance: aRaw },
          depth: 0,
          ...opts,
        })
      else if (c.queue !== qRaw || c.attendance !== aRaw)
        await p.update({
          collection: 'exam-entries',
          id: c.id,
          data: { queue: qRaw, ...(c.attendance !== aRaw ? { attendance: aRaw } : {}) },
          depth: 0,
          ...opts,
        })
    }
  }

  // hasil ujian
  for (const id of ch.results?.remove ?? [])
    await p.delete({ collection: 'exam-results', id, ...opts })
  for (const r of ch.results?.upsert ?? []) {
    const ex = await getExisting('exam-results', r.id)
    const data = {
      exam: m(r.examId),
      registrant: m(r.regId),
      scores: r.scores,
      total: r.total,
      passed: !!r.passed,
      note: r.note,
      at: r.at || null,
      syahadahNo: r.syahadahNo,
      syahadahDate: r.syahadahDate,
    }
    const exMapped = ex ? { ...ex, exam: idOf(ex.exam), registrant: idOf(ex.registrant) } : null
    if (!ex || Object.keys(patchOf(data, exMapped)).length)
      await save('exam-results', r.id, data, exMapped)
  }

  // check-in
  for (const id of ch.checkins?.remove ?? [])
    await p.delete({ collection: 'checkins', id, ...opts })
  for (const c of ch.checkins?.upsert ?? []) {
    if (!isTemp(c.id)) continue
    await save('checkins', c.id, { registrant: m(c.regId), at: c.at, by: c.by }, null)
  }
  return idMap
}
