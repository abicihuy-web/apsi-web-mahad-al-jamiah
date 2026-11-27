import {
  APIError,
  type CollectionBeforeChangeHook,
  type CollectionConfig,
  type Where,
} from 'payload'
import { hasRole, idOf, isAdmin, myId, myRegistrantId, roleOf } from './access'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Doc = Record<string, any>
const fail = (m: string) => new APIError(m, 400, undefined, true)

/** Baca satu dokumen tanpa akses (hanya untuk memeriksa invarian, tidak dikembalikan ke klien). */
const load = async (req: any, collection: any, id: unknown): Promise<Doc | null> => {
  const key = idOf(id)
  if (!key) return null
  try {
    return (await req.payload.findByID({
      collection,
      id: key,
      depth: 0,
      overrideAccess: true,
      req,
    })) as Doc
  } catch {
    return null
  }
}
const ownRegistrantRead =
  (field: string) =>
  ({ req }: { req: any }): boolean | Where => {
    const r = roleOf(req)
    if (r === 'cms' || r === 'admin' || r === 'musyrifah' || r === 'penguji') return true
    if (r === 'mahasantri') {
      const id = myRegistrantId(req)
      return id ? ({ [field]: { equals: id } } as Where) : false
    }
    return false
  }

const verifiedParticipants: CollectionBeforeChangeHook = async ({ data, req }) => {
  const ids: string[] = (data.participants ?? []).map((x: unknown) => idOf(x)).filter(Boolean)
  if (!ids.length) return data
  const found = await req.payload.count({
    collection: 'registrants',
    where: { and: [{ id: { in: ids } }, { status: { equals: 'Terverifikasi' } }] },
    overrideAccess: true,
  })
  if (found.totalDocs !== new Set(ids).size)
    throw fail('Semua peserta harus pendaftar yang pembayarannya sudah terverifikasi.')
  return data
}

const attendanceOptions = ['Hadir', 'Izin', 'Sakit', 'Alpa']

export const Activities: CollectionConfig = {
  slug: 'activities',
  labels: { singular: 'Kegiatan & Mentoring', plural: 'Kegiatan & Mentoring' },
  admin: { useAsTitle: 'name', group: 'Operasional' },
  access: {
    create: hasRole('admin', 'musyrifah'),
    read: ({ req }) => {
      const r = roleOf(req)
      if (r === 'mahasantri') {
        const id = myRegistrantId(req)
        return id ? { participants: { contains: id } } : false
      }
      return !!r
    },
    update: ({ req }) => {
      const r = roleOf(req)
      if (r === 'cms' || r === 'admin') return true
      return r === 'musyrifah' ? { pic: { equals: myId(req) } } : false
    },
    delete: ({ req }) => {
      const r = roleOf(req)
      if (r === 'cms' || r === 'admin') return true
      return r === 'musyrifah' ? { pic: { equals: myId(req) } } : false
    },
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'type', type: 'select', required: true, options: ['Kegiatan', 'Mentoring'] },
    { name: 'date', type: 'text', required: true, label: 'Tanggal (YYYY-MM-DD)' },
    { name: 'time', type: 'text', required: true },
    { name: 'place', type: 'text' },
    {
      name: 'pic',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      label: 'Penanggung jawab (Musyrifah)',
    },
    { name: 'participants', type: 'relationship', relationTo: 'registrants', hasMany: true },
    { name: 'quota', type: 'number', min: 1 },
    { name: 'note', type: 'textarea' },
  ],
  hooks: {
    beforeChange: [
      async (args) => {
        const { data, req, operation } = args
        if (roleOf(req) === 'musyrifah') {
          if (operation === 'create') data.pic = myId(req)
          else if (data.pic && idOf(data.pic) !== myId(req))
            throw fail('Penanggung jawab tidak dapat dialihkan.')
        }
        const pic = data.pic ? await load(req, 'users', data.pic) : null
        if (data.pic && (!pic || !['musyrifah', 'admin'].includes(pic.role)))
          throw fail('Penanggung jawab harus akun Musyrifah atau Admin.')
        if (data.participants) await verifiedParticipants(args)
        return data
      },
    ],
  },
}

export const Attendances: CollectionConfig = {
  slug: 'attendances',
  labels: { singular: 'Presensi Kegiatan', plural: 'Presensi Kegiatan' },
  admin: { group: 'Operasional', defaultColumns: ['activity', 'registrant', 'status'] },
  access: {
    create: hasRole('admin', 'musyrifah'),
    read: ownRegistrantRead('registrant'),
    update: hasRole('admin', 'musyrifah'),
    delete: hasRole('admin', 'musyrifah'),
  },
  fields: [
    {
      name: 'activity',
      type: 'relationship',
      relationTo: 'activities',
      required: true,
      index: true,
    },
    {
      name: 'registrant',
      type: 'relationship',
      relationTo: 'registrants',
      required: true,
      index: true,
    },
    { name: 'status', type: 'select', required: true, options: attendanceOptions },
  ],
  hooks: {
    beforeChange: [
      async ({ data, req, originalDoc, operation }) => {
        const aId = idOf(data.activity ?? originalDoc?.activity)
        const rId = idOf(data.registrant ?? originalDoc?.registrant)
        const act = await load(req, 'activities', aId)
        if (!act) throw fail('Kegiatan tidak ditemukan.')
        if (roleOf(req) === 'musyrifah' && idOf(act.pic) !== myId(req))
          throw fail('Presensi hanya dapat diisi oleh Musyrifah penanggung jawab kegiatan.')
        const parts = (act.participants ?? []).map((x: unknown) => idOf(x))
        if (!rId || !parts.includes(rId)) throw fail('Mahasantri bukan peserta kegiatan ini.')
        if (operation === 'create') {
          const dup = await req.payload.count({
            collection: 'attendances',
            where: { and: [{ activity: { equals: aId } }, { registrant: { equals: rId } }] },
            overrideAccess: true,
          })
          if (dup.totalDocs) throw fail('Presensi peserta ini sudah tercatat.')
        }
        return data
      },
    ],
  },
}

export const Setoran: CollectionConfig = {
  slug: 'setoran',
  labels: { singular: 'Setoran Hafalan', plural: 'Setoran Hafalan' },
  admin: { group: 'Operasional', defaultColumns: ['registrant', 'surah', 'date', 'quality'] },
  access: {
    create: hasRole('admin', 'musyrifah'),
    read: ownRegistrantRead('registrant'),
    update: hasRole('admin', 'musyrifah'),
    delete: hasRole('admin', 'musyrifah'),
  },
  fields: [
    {
      name: 'registrant',
      type: 'relationship',
      relationTo: 'registrants',
      required: true,
      index: true,
    },
    { name: 'surah', type: 'number', required: true, min: 1, max: 114 },
    { name: 'from', type: 'number', required: true, min: 1 },
    { name: 'to', type: 'number', required: true, min: 1 },
    { name: 'date', type: 'text', required: true },
    { name: 'listener', type: 'text' },
    { name: 'quality', type: 'select', required: true, options: ['Lancar', 'Perlu Murajaah'] },
  ],
  hooks: {
    beforeChange: [
      async ({ data, req, originalDoc }) => {
        const reg = await load(req, 'registrants', data.registrant ?? originalDoc?.registrant)
        if (!reg || reg.status !== 'Terverifikasi')
          throw fail('Setoran hanya untuk Mahasantri terverifikasi.')
        if (roleOf(req) === 'musyrifah' && idOf(reg.musyrifah) !== myId(req))
          throw fail('Musyrifah hanya dapat mencatat setoran Mahasantri binaannya.')
        const from = data.from ?? originalDoc?.from
        const to = data.to ?? originalDoc?.to
        if (from > to) throw fail('Ayat awal tidak boleh melebihi ayat akhir.')
        return data
      },
    ],
  },
}

export const Exams: CollectionConfig = {
  slug: 'exams',
  labels: { singular: 'Jadwal Ujian', plural: 'Jadwal Ujian' },
  admin: { useAsTitle: 'kind', group: 'Operasional' },
  access: {
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
    read: ({ req }) => {
      const r = roleOf(req)
      if (r === 'mahasantri') {
        const id = myRegistrantId(req)
        return id ? { participants: { contains: id } } : false
      }
      return !!r
    },
  },
  fields: [
    { name: 'kind', type: 'text', required: true, label: 'Jenis ujian' },
    { name: 'date', type: 'text', required: true },
    { name: 'session', type: 'text', required: true },
    { name: 'place', type: 'text' },
    { name: 'material', type: 'text' },
    { name: 'examiner', type: 'relationship', relationTo: 'users', label: 'Penguji' },
    { name: 'quota', type: 'number', min: 1 },
    { name: 'participants', type: 'relationship', relationTo: 'registrants', hasMany: true },
  ],
  hooks: {
    beforeChange: [
      async (args) => {
        const { data, req } = args
        if (data.examiner) {
          const u = await load(req, 'users', data.examiner)
          if (!u || u.role !== 'penguji') throw fail('Penguji harus akun dengan peran Penguji.')
        }
        if (data.participants) await verifiedParticipants(args)
        return data
      },
    ],
  },
}

const examinerGuard = async (req: any, examId: unknown) => {
  const exam = await load(req, 'exams', examId)
  if (!exam) throw fail('Ujian tidak ditemukan.')
  if (roleOf(req) === 'penguji' && idOf(exam.examiner) !== myId(req))
    throw fail('Hanya Penguji yang ditugaskan pada ujian ini yang dapat mengubahnya.')
  return exam
}

export const ExamEntries: CollectionConfig = {
  slug: 'exam-entries',
  labels: { singular: 'Peserta Ujian', plural: 'Peserta Ujian' },
  admin: { group: 'Operasional', defaultColumns: ['exam', 'registrant', 'attendance', 'queue'] },
  access: {
    create: isAdmin,
    read: ownRegistrantRead('registrant'),
    update: hasRole('admin', 'penguji'),
    delete: isAdmin,
  },
  fields: [
    { name: 'exam', type: 'relationship', relationTo: 'exams', required: true, index: true },
    {
      name: 'registrant',
      type: 'relationship',
      relationTo: 'registrants',
      required: true,
      index: true,
    },
    {
      name: 'queue',
      type: 'select',
      defaultValue: 'Belum',
      options: ['Belum', 'Sedang', 'Selesai'],
    },
    {
      name: 'attendance',
      type: 'select',
      defaultValue: 'Belum dicatat',
      options: ['Belum dicatat', 'Hadir', 'Tidak Hadir'],
      label: 'Kehadiran peserta',
    },
    { name: 'attendedBy', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
    { name: 'attendedAt', type: 'date', admin: { readOnly: true } },
  ],
  hooks: {
    beforeChange: [
      async ({ data, req, originalDoc, operation }) => {
        const examId = data.exam ?? originalDoc?.exam
        const exam = await examinerGuard(req, examId)
        const rId = idOf(data.registrant ?? originalDoc?.registrant)
        if (!(exam.participants ?? []).map((x: unknown) => idOf(x)).includes(rId))
          throw fail('Mahasantri bukan peserta ujian ini.')
        if (operation === 'create') {
          const dup = await req.payload.count({
            collection: 'exam-entries',
            where: { and: [{ exam: { equals: idOf(examId) } }, { registrant: { equals: rId } }] },
            overrideAccess: true,
          })
          if (dup.totalDocs) throw fail('Peserta sudah terdaftar pada ujian ini.')
        }
        if (data.attendance && data.attendance !== originalDoc?.attendance) {
          data.attendedBy = myId(req)
          data.attendedAt = new Date().toISOString()
        }
        return data
      },
    ],
  },
}

export const ExamResults: CollectionConfig = {
  slug: 'exam-results',
  labels: { singular: 'Hasil Ujian', plural: 'Hasil Ujian' },
  admin: { group: 'Operasional', defaultColumns: ['exam', 'registrant', 'total', 'passed'] },
  access: {
    create: hasRole('admin', 'penguji'),
    read: ownRegistrantRead('registrant'),
    update: hasRole('admin', 'penguji'),
    delete: isAdmin,
  },
  fields: [
    { name: 'exam', type: 'relationship', relationTo: 'exams', required: true, index: true },
    {
      name: 'registrant',
      type: 'relationship',
      relationTo: 'registrants',
      required: true,
      index: true,
    },
    { name: 'scores', type: 'json', required: true, label: 'Nilai per kriteria' },
    { name: 'total', type: 'number', required: true },
    { name: 'passed', type: 'checkbox', defaultValue: false },
    { name: 'note', type: 'textarea' },
    { name: 'at', type: 'date' },
    { name: 'syahadahNo', type: 'text' },
    { name: 'syahadahDate', type: 'text' },
  ],
  hooks: {
    beforeChange: [
      async ({ data, req, originalDoc }) => {
        const examId = idOf(data.exam ?? originalDoc?.exam)
        const rId = idOf(data.registrant ?? originalDoc?.registrant)
        await examinerGuard(req, examId)
        const entry = await req.payload.find({
          collection: 'exam-entries',
          where: { and: [{ exam: { equals: examId } }, { registrant: { equals: rId } }] },
          limit: 1,
          depth: 0,
          overrideAccess: true,
        })
        const e = entry.docs[0] as Doc | undefined
        if (!e) throw fail('Mahasantri bukan peserta ujian ini.')
        if (e.attendance !== 'Hadir')
          throw fail('Nilai hanya dapat diisi untuk peserta yang dicatat Hadir.')
        return data
      },
    ],
  },
}

export const Checkins: CollectionConfig = {
  slug: 'checkins',
  labels: { singular: 'Check-In', plural: 'Check-In' },
  admin: { group: 'Operasional', defaultColumns: ['registrant', 'at'] },
  access: {
    create: isAdmin,
    read: ownRegistrantRead('registrant'),
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'registrant',
      type: 'relationship',
      relationTo: 'registrants',
      required: true,
      unique: true,
    },
    { name: 'at', type: 'date', required: true },
    { name: 'by', type: 'text', label: 'Dicatat oleh' },
  ],
  hooks: {
    beforeChange: [
      async ({ data, req }) => {
        const reg = await load(req, 'registrants', data.registrant)
        if (!reg || reg.status !== 'Terverifikasi')
          throw fail('Check-in hanya untuk pendaftar dengan pembayaran terverifikasi.')
        return data
      },
    ],
  },
}
