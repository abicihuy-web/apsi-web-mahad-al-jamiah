import type { GlobalConfig } from 'payload'
import { adminField, anyone, hasRole } from '../collections/access'

export const Settings: GlobalConfig = {
  slug: 'settings',
  label: 'Pengaturan',
  admin: { group: 'Pendaftaran' },
  access: { read: anyone, update: hasRole('admin', 'penguji') },
  fields: [
    {
      name: 'payHours',
      access: { update: adminField },
      type: 'number',
      defaultValue: 24,
      min: 1,
      label: 'Batas bayar (jam)',
    },
    {
      name: 'reminderHours',
      access: { update: adminField },
      type: 'number',
      defaultValue: 6,
      min: 0,
      label: 'Pengingat (jam)',
    },
    {
      name: 'muiQuota',
      access: { update: adminField },
      type: 'number',
      min: 0,
      label: 'Kuota jalur MUI Jatim (kosong = belum ditetapkan)',
    },
    { name: 'mou', access: { update: adminField }, type: 'text', label: 'Berkas MoU (nama)' },
    {
      name: 'fee',
      access: { update: adminField },
      type: 'number',
      defaultValue: 8000000,
      min: 0,
      label: 'Biaya (Rp)',
    },
    {
      name: 'criteria',
      type: 'array',
      label: 'Kriteria Penilaian Ujian Tahfidz',
      access: { update: adminField },
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'weight', type: 'number', required: true, min: 0 },
      ],
    },
    {
      name: 'syahadahSeq',
      type: 'number',
      defaultValue: 0,
      min: 0,
      label: 'Nomor urut syahadah terakhir',
    },
  ],
}
