import type { Access, PayloadRequest } from 'payload'

export type AppRole = 'admin' | 'musyrifah' | 'penguji' | 'mahasantri'

type AppUserLike = { id: string; collection?: string; role?: AppRole; registrant?: unknown }

const asUser = (req: PayloadRequest) => (req.user ?? null) as AppUserLike | null

/** Admin Payload (CMS) selalu boleh; akun aplikasi ditentukan oleh `role`. */
export const roleOf = (req: PayloadRequest): AppRole | 'cms' | null => {
  const u = asUser(req)
  if (!u) return null
  if (u.collection === 'admins') return 'cms'
  return u.collection === 'users' ? (u.role ?? null) : null
}
export const idOf = (v: unknown): string | null => {
  if (!v) return null
  if (typeof v === 'string') return v
  if (typeof v === 'object' && 'id' in v) return String((v as { id: unknown }).id)
  return null
}
export const myRegistrantId = (req: PayloadRequest) => idOf(asUser(req)?.registrant)
export const myId = (req: PayloadRequest) => asUser(req)?.id ?? null

export const isAdmin: Access = ({ req }) => {
  const r = roleOf(req)
  return r === 'cms' || r === 'admin'
}
export const isStaff: Access = ({ req }) => {
  const r = roleOf(req)
  return r === 'cms' || r === 'admin' || r === 'musyrifah' || r === 'penguji'
}
export const hasRole =
  (...roles: AppRole[]): Access =>
  ({ req }) => {
    const r = roleOf(req)
    return r === 'cms' || (!!r && (roles as string[]).includes(r))
  }
export const anyone: Access = () => true

/** Field-level helper. */
export const adminField = ({ req }: { req: PayloadRequest }) => {
  const r = roleOf(req)
  return r === 'cms' || r === 'admin'
}
