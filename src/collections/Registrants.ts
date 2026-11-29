import { APIError, type CollectionConfig } from 'payload'
import { adminField, anyone, hasRole, isAdmin, myRegistrantId, roleOf } from './access'
import { validateRegistration } from '../lib/server/registration'

// Kolom milik server: diisi hook saat create, hanya admin yang bisa mengubah.
const sensitive = { update: adminField }

export const Registrants: CollectionConfig = {
  slug: 'registrants',
  labels: { singular: 'Pendaftar', plural: 'Pendaftar' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['regNo', 'name', 'status', 'emailStatus'],
    group: 'Pendaftaran',
  },
  access: {
    // Pendaftaran publik; semua kolom server-owned ditimpa di hook beforeValidate.
    create: anyone,
    read: ({ req }) => {
      const r = roleOf(req)
      if (r === 'cms' || r === 'admin' || r === 'musyrifah' || r === 'penguji') return true
      if (r === 'mahasantri') {
        const id = myRegistrantId(req)
        return id ? { id: { equals: id } } : false
      }
      return false
    },
    update: hasRole('admin', 'musyrifah'),
    delete: isAdmin,
  },
  fields: [
    { name: 'regNo', type: 'text', unique: true, index: true, admin: { readOnly: true } },
    { name: 'name', type: 'text', required: true },
    { name: 'nik', type: 'text', required: true, index: true },
    { name: 'email', type: 'email', required: true, label: 'Email (penerima kredensial)' },
    { name: 'gender', type: 'select', required: true, options: ['Putra', 'Putri'] },
    { name: 'kind', type: 'select', required: true, options: ['Baru', 'Lama'] },
    { name: 'contact', type: 'text', required: true },
    { name: 'wave', type: 'relationship', relationTo: 'waves', required: true },
    {
      name: 'track',
      type: 'select',
      required: true,
      defaultValue: 'Reguler',
      options: ['Reguler', 'MUI Jatim'],
    },
    { name: 'origin', type: 'text' },
    { name: 'letter', type: 'text', label: 'Nama berkas surat rekomendasi' },
    {
      name: 'source',
      type: 'select',
      defaultValue: 'Online',
      options: ['Online', 'Manual', 'Impor'],
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'Menunggu Pembayaran',
      options: ['Menunggu Pembayaran', 'Menunggu Verifikasi', 'Terverifikasi', 'Ditolak'],
      access: sensitive,
    },
    { name: 'va', type: 'text', access: sensitive },
    { name: 'deadline', type: 'date', access: sensitive },
    { name: 'proof', type: 'text', label: 'Nama berkas bukti bayar', access: sensitive },
    { name: 'note', type: 'textarea', access: sensitive },
    { name: 'payPlan', type: 'select', options: ['Lunas', 'Cicil 2×'], access: sensitive },
    { name: 'skema_biaya_tinggal', type: 'select', options: ['Lunas', 'Cicil 2x'], defaultValue: 'Lunas', label: 'Skema Biaya Tinggal', access: sensitive },
    { name: 'room', type: 'text', access: sensitive },
    { name: 'continuity', type: 'textarea', access: sensitive },
    { name: 'verifiedAt', type: 'date', access: sensitive },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      label: 'Akun Mahasantri',
      access: sensitive,
    },
    {
      name: 'emailStatus',
      type: 'select',
      defaultValue: 'Belum dikirim',
      options: ['Belum dikirim', 'Terkirim', 'Gagal'],
      access: sensitive,
    },
    { name: 'emailError', type: 'text', access: sensitive },
    { name: 'emailSentAt', type: 'date', access: sensitive },
    { name: 'targetJuz', type: 'text', label: 'Target hafalan' },
    {
      name: 'musyrifah',
      type: 'relationship',
      relationTo: 'users',
      label: 'Musyrifah pembimbing',
      filterOptions: { role: { equals: 'musyrifah' } },
    },
  ],
  hooks: {
    beforeValidate: [
      async ({ data, operation, req, originalDoc }) => {
        if (!data) return data
        if (operation === 'create') {
          const waveId = typeof data.wave === 'object' ? data.wave?.id : data.wave
          const errors = await validateRegistration(req.payload, {
            name: data.name,
            nik: data.nik,
            email: data.email,
            gender: data.gender,
            kind: data.kind,
            contact: data.contact,
            waveId,
            track: data.track ?? 'Reguler',
            origin: data.origin,
          })
          if (Object.keys(errors).length)
            throw new APIError(Object.values(errors)[0] as string, 400, undefined, true)
          const total = await req.payload.count({
            collection: 'registrants',
            overrideAccess: true,
            req,
          })
          const seq = total.totalDocs + 1
          const s = (await req.payload.findGlobal({ slug: 'settings', overrideAccess: true })) as {
            payHours?: number
          }
          // Kolom milik server tidak boleh ditentukan pengirim.
          const role = roleOf(req)
          data.status = 'Menunggu Pembayaran'
          data.regNo = `REG-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`
          data.va = '88' + String(seq).padStart(12, '0')
          data.deadline = new Date(Date.now() + (s.payHours ?? 24) * 3600e3).toISOString()
          data.emailStatus = 'Belum dikirim'
          for (const k of [
            'proof',
            'note',
            'user',
            'verifiedAt',
            'emailError',
            'emailSentAt',
            'targetJuz',
            'musyrifah',
          ])
            delete data[k]
          if (role !== 'cms' && role !== 'admin') {
            data.source = 'Online'
          }
        } else if (operation === 'update') {
          if (roleOf(req) === 'musyrifah') {
            const bad = Object.keys(data).filter((k) => !['targetJuz', 'musyrifah'].includes(k))
            if (bad.length)
              throw new APIError(
                'Musyrifah hanya dapat mengubah target hafalan dan pembimbing.',
                403,
                undefined,
                true,
              )
          }
          if (
            data.status === 'Terverifikasi' &&
            originalDoc?.status !== 'Terverifikasi' &&
            !req.context.verifyFlow
          )
            throw new APIError(
              'Status Terverifikasi hanya dapat diberikan melalui alur verifikasi pembayaran.',
              400,
              undefined,
              true,
            )
        }
        return data
      },
    ],
  },
}
