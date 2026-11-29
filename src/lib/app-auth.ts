import { cookies } from 'next/headers'
import { getPayloadClient } from '@/lib/payload'

const COOKIE = 'app-session'

export type AppUser = {
  id: string
  collection: 'users'
  role: 'admin' | 'musyrifah' | 'penguji' | 'mahasantri'
  email: string
  name: string
  nik?: string | null
  phone?: string | null
  registrant?: unknown
}

/**
 * Autentikasi akun aplikasi (collection `users`) lewat cookie HTTP-only `app-session`.
 * Sepenuhnya terpisah dari sesi Admin Payload: hanya token ini yang divalidasi.
 */
export function createAppAuth(collection: 'users') {
  const options = (maxAge: number) => {
    const isProd =
      process.env.NODE_ENV === 'production' || !!process.env.FIGMA_PUBLIC_URL?.startsWith('https')
    return {
      httpOnly: true,
      secure: isProd,
      // Pratinjau tampil di dalam iframe, jadi cookie harus dapat dikirim lintas-situs di produksi.
      // Di lokal/dev tanpa HTTPS, gunakan 'lax'.
      sameSite: (isProd ? 'none' : 'lax') as any,
      partitioned: isProd,
      path: '/',
      maxAge,
    }
  }
  return {
    async login(email: string, password: string) {
      const payload = await getPayloadClient()
      const res = await payload.login({ collection, data: { email, password } })
      if (!res.token) throw new Error('Login gagal')
      const exp = res.exp ?? Math.floor(Date.now() / 1000) + 3600 * 24
      ;(await cookies()).set(
        COOKIE,
        res.token,
        options(Math.max(60, exp - Math.floor(Date.now() / 1000))),
      )
      return res.user as unknown as AppUser
    },
    async logout() {
      ;(await cookies()).set(COOKIE, '', options(0))
    },
    async currentUser(): Promise<AppUser | null> {
      const token = (await cookies()).get(COOKIE)?.value
      if (!token) return null
      const payload = await getPayloadClient()
      // Hanya token ini yang diteruskan; cookie Admin CMS tidak ikut.
      const { user } = await payload.auth({
        headers: new Headers({ Authorization: `JWT ${token}` }),
      })
      if (!user || user.collection !== collection) return null
      return user as unknown as AppUser
    },
  }
}

export const appAuth = createAppAuth('users')
