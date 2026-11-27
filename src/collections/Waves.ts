import type { CollectionConfig, Field } from 'payload'
import { anyone, isAdmin } from './access'

const quota = (name: string, label: string): Field => ({
  name,
  type: 'group',
  label,
  fields: [
    { name: 'putraBaru', type: 'number', defaultValue: 0, min: 0, label: 'Putra Baru' },
    { name: 'putriBaru', type: 'number', defaultValue: 0, min: 0, label: 'Putri Baru' },
    { name: 'putraLama', type: 'number', defaultValue: 0, min: 0, label: 'Putra Lama' },
    { name: 'putriLama', type: 'number', defaultValue: 0, min: 0, label: 'Putri Lama' },
  ],
})

export const Waves: CollectionConfig = {
  slug: 'waves',
  labels: { singular: 'Gelombang', plural: 'Gelombang' },
  admin: { useAsTitle: 'name', group: 'Pendaftaran' },
  access: { read: anyone, create: isAdmin, update: isAdmin, delete: isAdmin },
  fields: [
    { name: 'name', type: 'text', required: true, label: 'Nama gelombang' },
    { name: 'open', type: 'text', required: true, label: 'Pembukaan (YYYY-MM-DD)' },
    { name: 'close', type: 'text', required: true, label: 'Penutupan (YYYY-MM-DD)' },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'Terjadwal',
      options: ['Aktif', 'Terjadwal', 'Berakhir'],
      required: true,
    },
    quota('quota', 'Kuota per kategori'),
    quota('base', 'Terisi sebelum sistem ini dipakai'),
  ],
}
