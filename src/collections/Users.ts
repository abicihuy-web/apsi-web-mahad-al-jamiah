import type { CollectionConfig, Where } from 'payload'
import { adminField, idOf, isAdmin, myId, roleOf } from './access'

/**
 * Akun aplikasi (Admin, Musyrifah, Penguji, Mahasantri). Terpisah dari `admins`
 * (editor CMS). Akun Mahasantri dibuat server-side setelah pembayaran diverifikasi.
 */
export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Akun Aplikasi', plural: 'Akun Aplikasi' },
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'email', 'role'], group: 'Akun' },
  auth: { tokenExpiration: 60 * 60 * 24 * 7 },
  access: {
    admin: () => false,
    create: isAdmin,
    delete: isAdmin,
    read: ({ req }): boolean | Where => {
      const r = roleOf(req)
      if (r === 'cms' || r === 'admin') return true
      if (!r) return false
      // Staf terlihat oleh semua pengguna aplikasi; akun Mahasantri hanya diri sendiri.
      return { or: [{ role: { not_equals: 'mahasantri' } }, { id: { equals: myId(req) ?? '' } }] }
    },
    update: ({ req }) => {
      const r = roleOf(req)
      if (r === 'cms' || r === 'admin') return true
      const id = myId(req)
      return id ? { id: { equals: id } } : false
    },
  },
  fields: [
    { name: 'name', type: 'text', required: true, label: 'Nama' },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'mahasantri',
      options: ['admin', 'musyrifah', 'penguji', 'mahasantri'],
      access: { create: adminField, update: adminField },
    },
    {
      name: 'nik',
      type: 'text',
      index: true,
      label: 'NIK',
      access: { update: adminField },
    },
    { name: 'phone', type: 'text', label: 'Kontak' },
    {
      name: 'registrant',
      type: 'relationship',
      relationTo: 'registrants',
      label: 'Data pendaftar',
      access: { create: adminField, update: adminField },
    },
  ],
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (data?.registrant) data.registrant = idOf(data.registrant)
        return data
      },
    ],
  },
}
