/** Pengiriman email transaksional (server-only). Kunci ada di env, tidak pernah ke klien. */
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  )

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)
}

export async function sendEmail(to: string, subject: string, html: string, text: string) {
  const key = process.env.RESEND_API_KEY
  const from = process.env.EMAIL_FROM
  if (!key || !from)
    return {
      ok: false as const,
      error: 'Layanan email belum dikonfigurasi (RESEND_API_KEY / EMAIL_FROM).',
    }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
    })
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { message?: string }
      return {
        ok: false as const,
        error: `Penyedia email menolak pengiriman: ${body.message ?? res.status}`,
      }
    }
    return { ok: true as const }
  } catch {
    return { ok: false as const, error: 'Tidak dapat menghubungi penyedia email.' }
  }
}

export async function sendCredentials(args: {
  to: string
  name: string
  regNo: string
  password: string
  reissued: boolean
}) {
  const site = process.env.NEXT_PUBLIC_SITE_URL || ''
  const subject = args.reissued
    ? 'Kata sandi sementara baru - Ma\u2019had Al-Jami\u2019ah UIN Sunan Ampel'
    : 'Akun Mahasantri Anda - Ma\u2019had Al-Jami\u2019ah UIN Sunan Ampel'
  const html = `<div style="font-family:Arial,sans-serif;color:#173126;max-width:520px">
<h2 style="color:#0f4d36">Assalamu\u2019alaikum, ${esc(args.name)}</h2>
<p>Pembayaran pendaftaran Anda (${esc(args.regNo)}) telah <b>diverifikasi</b>. Berikut akun masuk Anda:</p>
<table style="background:#eef4f1;border-radius:12px;padding:14px"><tr><td>Email</td><td><b>${esc(args.to)}</b></td></tr>
<tr><td>Kata sandi sementara</td><td><b style="font-family:monospace;font-size:16px">${esc(args.password)}</b></td></tr></table>
<p>Masuk sebagai <b>Mahasantri</b>${site ? ` di <a href="${esc(site)}">${esc(site)}</a>` : ''}, lalu segera ganti kata sandi melalui menu Profil.</p>
<p style="color:#667a70;font-size:12px">Jangan bagikan kata sandi ini kepada siapa pun.</p></div>`
  const text = `Assalamu'alaikum ${args.name},\n\nPembayaran ${args.regNo} telah diverifikasi.\nEmail: ${args.to}\nKata sandi sementara: ${args.password}\n${site ? `Masuk: ${site}\n` : ''}Segera ganti kata sandi melalui menu Profil.`
  return sendEmail(args.to, subject, html, text)
}
